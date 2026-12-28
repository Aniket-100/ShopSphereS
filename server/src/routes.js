import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { User, Product, Order } from './models.js';
import { requireAuth, allowRoles, requireApprovedSeller } from './middleware.js';

const router = Router();
const registerSchema = z.object({ name: z.string().trim().min(2).max(80), email: z.string().email().max(150), password: z.string().min(8).max(100) });
const productSchema = z.object({
  title: z.string().trim().min(3).max(120), description: z.string().trim().min(10).max(3000),
  category: z.string().trim().min(2).max(60), price: z.coerce.number().positive().max(10000000),
  stock: z.coerce.number().int().min(0).max(1000000),
  imageUrl: z.string().url().max(1000).optional().or(z.literal(''))
});
const cookieOptions = () => ({
  httpOnly: true, secure: process.env.COOKIE_SECURE === 'true',
  sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 * 1000
});
function issueCookie(res, user) {
  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.cookie('shopsphere_token', token, cookieOptions());
}
function safeUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, sellerStatus: user.sellerStatus };
}

router.post('/auth/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
  const email = parsed.data.email.toLowerCase();
  if (await User.exists({ email })) return res.status(409).json({ message: 'An account with this email already exists.' });
  const password = await bcrypt.hash(parsed.data.password, 12);
  const user = await User.create({ ...parsed.data, email, password, role: 'customer' });
  issueCookie(res, user);
  res.status(201).json({ user: safeUser(user) });
});

router.post('/auth/login', async (req, res) => {
  const parsed = z.object({ email: z.string().email(), password: z.string().min(1) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Enter a valid email and password.' });
  const user = await User.findOne({ email: parsed.data.email.toLowerCase() }).select('+password');
  if (!user || !(await bcrypt.compare(parsed.data.password, user.password))) return res.status(401).json({ message: 'Invalid email or password.' });
  if (!user.isActive) return res.status(403).json({ message: 'This account has been disabled.' });
  issueCookie(res, user);
  res.json({ user: safeUser(user) });
});
router.post('/auth/logout', (req, res) => { res.clearCookie('shopsphere_token', { ...cookieOptions(), maxAge: undefined }); res.json({ message: 'Signed out.' }); });
router.get('/auth/me', requireAuth, (req, res) => res.json({ user: safeUser(req.user) }));

router.get('/products', async (req, res) => {
  const filter = { status: 'active' };
  if (req.query.category) filter.category = String(req.query.category).slice(0, 60);
  if (req.query.q) filter.$text = { $search: String(req.query.q).slice(0, 100) };
  const products = await Product.find(filter).populate('seller', 'name').sort({ createdAt: -1 }).limit(60);
  res.json({ products });
});
router.get('/products/:id', async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, status: 'active' }).populate('seller', 'name');
  if (!product) return res.status(404).json({ message: 'Product not found.' });
  res.json({ product });
});

router.post('/seller/request', requireAuth, allowRoles('customer'), async (req, res) => {
  if (req.user.sellerStatus === 'pending') return res.status(409).json({ message: 'Your seller request is already pending.' });
  req.user.sellerStatus = 'pending';
  await req.user.save();
  res.json({ message: 'Seller request submitted for admin review.' });
});
router.post('/seller/products', requireAuth, allowRoles('seller'), requireApprovedSeller, async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
  const product = await Product.create({ ...parsed.data, seller: req.user.id, status: 'pending' });
  res.status(201).json({ product, message: 'Product submitted for review.' });
});
router.get('/seller/products', requireAuth, allowRoles('seller'), requireApprovedSeller, async (req, res) => {
  const products = await Product.find({ seller: req.user.id }).sort({ createdAt: -1 });
  res.json({ products });
});
router.patch('/seller/products/:id', requireAuth, allowRoles('seller'), requireApprovedSeller, async (req, res) => {
  const parsed = productSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
  const product = await Product.findOne({ _id: req.params.id, seller: req.user.id });
  if (!product) return res.status(404).json({ message: 'Product not found or not owned by you.' });
  Object.assign(product, parsed.data, { status: 'pending' });
  await product.save();
  res.json({ product, message: 'Changes submitted for review.' });
});
router.get('/seller/orders', requireAuth, allowRoles('seller'), requireApprovedSeller, async (req, res) => {
  const orders = await Order.find({ 'items.seller': req.user.id }).populate('customer', 'name email').sort({ createdAt: -1 });
  const filtered = orders.map(o => ({ ...o.toObject(), items: o.items.filter(i => String(i.seller) === req.user.id) }));
  res.json({ orders: filtered });
});

router.post('/orders', requireAuth, allowRoles('customer'), async (req, res) => {
  const parsed = z.object({ items: z.array(z.object({ productId: z.string(), quantity: z.coerce.number().int().min(1).max(20) })).min(1).max(30), address: z.string().trim().min(10).max(500) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Provide products, quantities and a complete delivery address.' });
  const ids = parsed.data.items.map(i => i.productId);
  const products = await Product.find({ _id: { $in: ids }, status: 'active' });
  if (products.length !== new Set(ids).size) return res.status(400).json({ message: 'One or more products are unavailable.' });
  const byId = new Map(products.map(p => [String(p._id), p]));
  let total = 0;
  const items = [];
  for (const requested of parsed.data.items) {
    const p = byId.get(requested.productId);
    if (!p || p.stock < requested.quantity) return res.status(400).json({ message: `Insufficient stock for ${p?.title || 'a product'}.` });
    total += p.price * requested.quantity;
    items.push({ product: p._id, seller: p.seller, title: p.title, quantity: requested.quantity, unitPrice: p.price, imageUrl: p.imageUrl });
  }
  for (const requested of parsed.data.items) await Product.updateOne({ _id: requested.productId, stock: { $gte: requested.quantity } }, { $inc: { stock: -requested.quantity } });
  const order = await Order.create({ customer: req.user.id, items, total, address: parsed.data.address, paymentMethod: 'cod' });
  res.status(201).json({ order, message: 'Order placed successfully (Cash on Delivery).' });
});
router.get('/orders/mine', requireAuth, allowRoles('customer'), async (req, res) => {
  const orders = await Order.find({ customer: req.user.id }).sort({ createdAt: -1 });
  res.json({ orders });
});

router.get('/admin/overview', requireAuth, allowRoles('admin'), async (req, res) => {
  const [users, sellers, products, orders, revenue] = await Promise.all([
    User.countDocuments(), User.countDocuments({ role: 'seller' }), Product.countDocuments(), Order.countDocuments(),
    Order.aggregate([{ $match: { status: { $ne: 'cancelled' } } }, { $group: { _id: null, total: { $sum: '$total' } } }])
  ]);
  res.json({ users, sellers, products, orders, revenue: revenue[0]?.total || 0 });
});
router.get('/admin/seller-requests', requireAuth, allowRoles('admin'), async (req, res) => {
  const sellers = await User.find({ sellerStatus: 'pending' }).select('name email createdAt');
  res.json({ sellers });
});
router.patch('/admin/sellers/:id', requireAuth, allowRoles('admin'), async (req, res) => {
  const parsed = z.object({ decision: z.enum(['approve', 'reject']) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid decision.' });
  const user = await User.findById(req.params.id);
  if (!user || user.sellerStatus !== 'pending') return res.status(404).json({ message: 'Pending seller request not found.' });
  user.sellerStatus = parsed.data.decision === 'approve' ? 'approved' : 'rejected';
  if (parsed.data.decision === 'approve') user.role = 'seller';
  await user.save();
  res.json({ message: `Seller request ${parsed.data.decision}d.` });
});
router.get('/admin/products', requireAuth, allowRoles('admin'), async (req, res) => {
  const products = await Product.find({ status: 'pending' }).populate('seller', 'name email').sort({ createdAt: -1 });
  res.json({ products });
});
router.patch('/admin/products/:id', requireAuth, allowRoles('admin'), async (req, res) => {
  const parsed = z.object({ decision: z.enum(['approve', 'reject']) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid decision.' });
  const product = await Product.findByIdAndUpdate(req.params.id, { status: parsed.data.decision === 'approve' ? 'active' : 'rejected' }, { new: true });
  if (!product) return res.status(404).json({ message: 'Product not found.' });
  res.json({ message: `Product ${parsed.data.decision}d.` });
});
router.get('/admin/users', requireAuth, allowRoles('admin'), async (req, res) => {
  const users = await User.find().select('name email role sellerStatus isActive createdAt').sort({ createdAt: -1 }).limit(100);
  res.json({ users });
});
router.patch('/admin/users/:id', requireAuth, allowRoles('admin'), async (req, res) => {
  const parsed = z.object({ isActive: z.boolean() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid account status.' });
  if (req.params.id === req.user.id) return res.status(400).json({ message: 'You cannot disable your own admin account.' });
  const user = await User.findByIdAndUpdate(req.params.id, { isActive: parsed.data.isActive }, { new: true });
  if (!user) return res.status(404).json({ message: 'User not found.' });
  res.json({ message: `Account ${parsed.data.isActive ? 'enabled' : 'disabled'}.` });
});

export default router;
