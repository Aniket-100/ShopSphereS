import jwt from 'jsonwebtoken';
import { User } from './models.js';

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.shopsphere_token;
    if (!token) return res.status(401).json({ message: 'Please sign in to continue.' });
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) return res.status(401).json({ message: 'Account unavailable.' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Session expired. Please sign in again.' });
  }
}

export function allowRoles(...roles) {
  return (req, res, next) => roles.includes(req.user?.role)
    ? next()
    : res.status(403).json({ message: 'You do not have permission to perform this action.' });
}

export function requireApprovedSeller(req, res, next) {
  if (req.user?.role === 'admin' || (req.user?.role === 'seller' && req.user?.sellerStatus === 'approved')) return next();
  return res.status(403).json({ message: 'Your seller account must be approved first.' });
}
