import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { Search, ShoppingBag, UserRound, Store, ShieldCheck, LogOut, Plus, Package, Menu, X, ArrowRight, Sparkles, CheckCircle2, Clock3, Trash2 } from 'lucide-react';

const money = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);
const fallback = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900&q=80';

function App() {
  const [user, setUser] = useState(null);
  const [products, setProducts] = useState([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [cart, setCart] = useState([]);
  const [view, setView] = useState('home');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);

  const notify = message => { setToast(message); setTimeout(() => setToast(''), 3200); };
  const loadProducts = async () => { try { const data = await api('/products'); setProducts(data.products); } catch (e) { notify(e.message); } };
  useEffect(() => { loadProducts(); api('/auth/me').then(d => setUser(d.user)).catch(() => {}); }, []);
  const categories = ['All', ...new Set(products.map(p => p.category))];
  const visible = useMemo(() => products.filter(p => (category === 'All' || p.category === category) && (p.title + ' ' + p.description + ' ' + p.category).toLowerCase().includes(query.toLowerCase())), [products, category, query]);
  const cartTotal = cart.reduce((s, x) => s + x.price * x.quantity, 0);

  const addToCart = product => {
    if (!user) { setView('login'); notify('Sign in to add products to your cart.'); return; }
    if (user.role !== 'customer') { notify('Shopping cart is available to customer accounts.'); return; }
    setCart(old => old.some(x => x._id === product._id) ? old.map(x => x._id === product._id ? { ...x, quantity: Math.min(x.quantity + 1, 20) } : x) : [...old, { ...product, quantity: 1 }]);
    notify('Added to your cart.');
  };
  const signOut = async () => { try { await api('/auth/logout', { method: 'POST' }); } finally { setUser(null); setCart([]); setView('home'); notify('You are signed out.'); } };

  return <div className="app-shell">
    <header className="topbar">
      <button className="mobile-toggle icon-btn" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle menu">{mobileMenu ? <X/> : <Menu/>}</button>
      <button className="brand" onClick={() => setView('home')}><span className="brand-mark"><ShoppingBag size={20}/></span><span>shop<span className="brand-light">sphere</span><small>MARKETPLACE</small></span></button>
      <div className="search-wrap"><Search size={18}/><input value={query} onChange={e => {setQuery(e.target.value); setView('home');}} placeholder="Search products, brands and more..." /><kbd>⌘ K</kbd></div>
      <nav className={mobileMenu ? 'nav open' : 'nav'}>
        <button onClick={() => {setView('home');setMobileMenu(false)}}>Explore</button>
        <button onClick={() => {setView('seller');setMobileMenu(false)}}>Sell on ShopSphere</button>
      </nav>
      <div className="header-actions">
        {user?.role === 'customer' && <button className="icon-btn cart-btn" onClick={() => setView('cart')} aria-label="Cart"><ShoppingBag size={19}/><i>{cart.reduce((s,x)=>s+x.quantity,0)}</i></button>}
        {user ? <div className="user-menu"><button className="avatar" onClick={() => setView(user.role === 'admin' ? 'admin' : user.role === 'seller' ? 'seller' : 'account')}>{user.name?.[0]?.toUpperCase()}</button><span className="user-name">{user.name.split(' ')[0]}</span><button className="icon-btn" onClick={signOut} title="Sign out"><LogOut size={17}/></button></div> : <button className="sign-in" onClick={() => setView('login')}>Sign in <ArrowRight size={16}/></button>}
      </div>
    </header>

    <main>
      {view === 'home' && <><section className="hero">
        <div className="hero-copy"><div className="eyebrow"><Sparkles size={14}/> THE MARKETPLACE, REIMAGINED</div><h1>Good finds.<br/><em>Great stories.</em></h1><p>Discover thoughtfully selected products from independent sellers. Your next favourite thing is just a click away.</p><div className="hero-buttons"><button className="primary-btn" onClick={() => document.getElementById('catalog')?.scrollIntoView({behavior:'smooth'})}>Explore collection <ArrowRight size={17}/></button><button className="text-btn" onClick={() => setView(user?.role === 'seller' ? 'seller' : 'seller')}>Start selling <span>↗</span></button></div><div className="hero-proof"><div className="proof-avatars"><b>A</b><b>M</b><b>R</b></div><span><strong>Independent sellers</strong><br/>One community, many discoveries</span></div></div>
        <div className="hero-art"><div className="hero-orbit orbit-one"></div><div className="hero-orbit orbit-two"></div><div className="hero-image"><img src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1000&q=85" alt="Curated fashion collection"/></div><div className="floating-card float-top"><span className="float-icon">✦</span><div><b>Curated for you</b><small>Fresh finds every day</small></div></div><div className="floating-card float-bottom"><span className="float-dot"></span><div><b>Made to discover</b><small>Shop independent</small></div></div></div>
      </section>
      <section className="trust-strip"><div><strong>01</strong><span>Independent sellers</span></div><div><strong>02</strong><span>Thoughtful discovery</span></div><div><strong>03</strong><span>Secure checkout</span></div><div><strong>04</strong><span>One easy marketplace</span></div></section>
      <section id="catalog" className="catalog section-wrap"><div className="section-heading"><div><div className="eyebrow">THE COLLECTION</div><h2>Find your <em>next thing.</em></h2></div><span className="result-count">{visible.length} products</span></div>
        <div className="category-row">{categories.map(c => <button key={c} className={category===c?'category active':'category'} onClick={()=>setCategory(c)}>{c}</button>)}</div>
        {visible.length ? <div className="product-grid">{visible.map(p => <article className="product-card" key={p._id}><div className="product-photo"><img src={p.imageUrl || fallback} alt={p.title} onError={e=>e.currentTarget.src=fallback}/><span className="product-tag">DISCOVER</span><button className="quick-add" onClick={()=>addToCart(p)} aria-label="Add to cart"><Plus size={19}/></button></div><div className="product-info"><span className="product-category">{p.category}</span><h3>{p.title}</h3><div className="product-meta"><strong>{money(p.price)}</strong><span>by {p.seller?.name || 'ShopSphere seller'}</span></div></div></article>)}</div> : <div className="empty-state"><Package size={30}/><h3>No products found just yet</h3><p>Try another search or category. New discoveries are on their way.</p></div>}
      </section></>}
      {view === 'login' && <AuthPanel mode="login" onDone={u=>{setUser(u);setView('home');notify('Welcome back!')}} onSwitch={()=>setView('register')}/>}
      {view === 'register' && <AuthPanel mode="register" onDone={u=>{setUser(u);setView('home');notify('Your account is ready.')}} onSwitch={()=>setView('login')}/>}
      {view === 'cart' && <CartPanel cart={cart} setCart={setCart} total={cartTotal} notify={notify} onDone={()=>{setView('account');notify('Your order has been placed.')}}/>}
      {view === 'seller' && <SellerPanel user={user} onLogin={()=>setView('login')} notify={notify} refresh={loadProducts}/>}
      {view === 'admin' && <AdminPanel user={user} onLogin={()=>setView('login')} notify={notify}/>}
      {view === 'account' && <AccountPanel user={user} onLogin={()=>setView('login')}/>}
    </main>
    <footer><div className="footer-brand"><span className="brand-mark"><ShoppingBag size={18}/></span><b>shopsphere</b></div><span>Discover more. Shop better.</span><span>© 2026 ShopSphere Marketplace</span></footer>
    {toast && <div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
  </div>;
}

function AuthPanel({mode,onDone,onSwitch}) {
  const [form,setForm]=useState({name:'',email:'',password:''}); const [error,setError]=useState(''); const [loading,setLoading]=useState(false);
  const submit=async e=>{e.preventDefault();setLoading(true);setError('');try{const d=await api(`/auth/${mode}`,{method:'POST',body:JSON.stringify(form)});onDone(d.user);}catch(err){setError(err.message);}finally{setLoading(false);}};
  return <section className="auth-layout"><div className="auth-aside"><div className="eyebrow">WELCOME TO THE COMMUNITY</div><h2>Make room for<br/><em>good things.</em></h2><p>One account opens the door to a world of independent discoveries.</p></div><form className="form-card" onSubmit={submit}><span className="form-kicker">{mode==='login'?'YOUR ACCOUNT':'JOIN THE MARKETPLACE'}</span><h2>{mode==='login'?'Welcome back':'Create your account'}</h2><p>{mode==='login'?'Sign in to continue your shopping journey.':'Start discovering products from independent sellers.'}</p>{mode==='register'&&<label>Full name<input required minLength="2" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Your name"/></label>}<label>Email address<input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder="you@example.com"/></label><label>Password<input required minLength="8" type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} placeholder="At least 8 characters"/></label>{error&&<div className="error-msg">{error}</div>}<button className="primary-btn full" disabled={loading}>{loading?'Please wait...':mode==='login'?'Sign in':'Create account'} <ArrowRight size={16}/></button><div className="switch-auth">{mode==='login'?"New to ShopSphere?":"Already have an account?"} <button type="button" onClick={onSwitch}>{mode==='login'?'Create an account':'Sign in'}</button></div><small className="secure-note"><ShieldCheck size={14}/> Your account is protected with secure authentication.</small></form></section>;
}

function CartPanel({cart,setCart,total,notify,onDone}) {
  const [address,setAddress]=useState(''); const [error,setError]=useState(''); const [loading,setLoading]=useState(false);
  const checkout=async()=>{setLoading(true);setError('');try{await api('/orders',{method:'POST',body:JSON.stringify({items:cart.map(x=>({productId:x._id,quantity:x.quantity})),address})});setCart([]);onDone();}catch(e){setError(e.message);}finally{setLoading(false);}};
  return <section className="dashboard section-wrap"><div className="eyebrow">YOUR BAG</div><h2>Shopping <em>cart.</em></h2><div className="cart-layout"><div className="panel">{cart.length?cart.map(x=><div className="cart-line" key={x._id}><img src={x.imageUrl||fallback} alt=""/><div className="cart-line-info"><b>{x.title}</b><span>{money(x.price)} each</span><div className="qty"><button onClick={()=>setCart(c=>c.map(y=>y._id===x._id?{...y,quantity:Math.max(1,y.quantity-1)}:y))}>−</button>{x.quantity}<button onClick={()=>setCart(c=>c.map(y=>y._id===x._id?{...y,quantity:Math.min(20,y.quantity+1)}:y))}>+</button></div></div><strong>{money(x.price*x.quantity)}</strong><button className="icon-btn" onClick={()=>setCart(c=>c.filter(y=>y._id!==x._id))}><Trash2 size={16}/></button></div>):<div className="empty-state"><ShoppingBag/><h3>Your bag is waiting</h3><p>Add something you love from the collection.</p></div>}</div><div className="panel checkout-box"><h3>Order summary</h3><div className="summary-line"><span>Subtotal</span><b>{money(total)}</b></div><div className="summary-line"><span>Delivery</span><b>Calculated later</b></div><div className="summary-total"><span>Total</span><strong>{money(total)}</strong></div><label>Delivery address<textarea value={address} onChange={e=>setAddress(e.target.value)} placeholder="House / street, area, city, PIN code..." rows="4"/></label><div className="cod-note">Cash on Delivery · Payment collected at delivery</div>{error&&<div className="error-msg">{error}</div>}<button className="primary-btn full" disabled={!cart.length||address.trim().length<10||loading} onClick={checkout}>{loading?'Placing order...':'Place order'} <ArrowRight size={16}/></button></div></div></section>;
}

function SellerPanel({user,onLogin,notify,refresh}) {
  const [form,setForm]=useState({title:'',description:'',category:'Lifestyle',price:'',stock:'1',imageUrl:''}); const [mine,setMine]=useState([]); const [orders,setOrders]=useState([]);
  const load=async()=>{try{const d=await api('/seller/products');setMine(d.products);const o=await api('/seller/orders');setOrders(o.orders);}catch(e){notify(e.message);}};
  useEffect(()=>{if(user?.role==='seller'&&user.sellerStatus==='approved')load();},[user]);
  const request=async()=>{try{const d=await api('/seller/request',{method:'POST'});notify(d.message);location.reload();}catch(e){notify(e.message);}};
  const create=async e=>{e.preventDefault();try{const d=await api('/seller/products',{method:'POST',body:JSON.stringify(form)});notify(d.message);setForm({title:'',description:'',category:'Lifestyle',price:'',stock:'1',imageUrl:''});load();refresh();}catch(err){notify(err.message);}};
  if(!user)return <SignInPrompt onLogin={onLogin} title="Your store starts here." text="Sign in or create a customer account, then request seller access."/>;
  if(user.role==='customer')return <section className="dashboard section-wrap"><div className="eyebrow">SELLER CENTRE</div><h2>Build your <em>store.</em></h2><div className="panel seller-request"><Store size={34}/><h3>Start selling on ShopSphere</h3><p>Reach new customers and manage your products from one simple dashboard. Seller access is reviewed by our marketplace team.</p><button className="primary-btn" onClick={request}>Request seller access <ArrowRight size={16}/></button></div></section>;
  if(user.role!=='seller')return <SignInPrompt onLogin={onLogin} title="Seller workspace" text="The seller workspace is available to approved seller accounts."/>;
  if(user.sellerStatus!=='approved')return <section className="dashboard section-wrap"><div className="eyebrow">SELLER CENTRE</div><h2>Application <em>status.</em></h2><div className="panel status-panel"><Clock3/><h3>{user.sellerStatus==='pending'?'Your request is under review':'Seller access not active'}</h3><p>{user.sellerStatus==='pending'?'Our admin team will review your request. You can return here later.':'Your seller request was not approved. Please contact marketplace support.'}</p></div></section>;
  return <section className="dashboard section-wrap"><div className="eyebrow">SELLER WORKSPACE</div><h2>Your store, <em>your way.</em></h2><div className="dash-stats"><div className="stat-card"><Package/><span>My products</span><b>{mine.length}</b></div><div className="stat-card"><ShoppingBag/><span>Orders containing my products</span><b>{orders.length}</b></div></div><div className="seller-grid"><form className="panel seller-form" onSubmit={create}><h3><Plus size={18}/> Add a product</h3><label>Product title<input required minLength="3" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label><label>Description<textarea required minLength="10" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><div className="two-fields"><label>Category<input required value={form.category} onChange={e=>setForm({...form,category:e.target.value})}/></label><label>Price (₹)<input required type="number" min="1" value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></label></div><div className="two-fields"><label>Stock<input required type="number" min="0" value={form.stock} onChange={e=>setForm({...form,stock:e.target.value})}/></label><label>Image URL<input type="url" value={form.imageUrl} onChange={e=>setForm({...form,imageUrl:e.target.value})} placeholder="https://..."/></label></div><button className="primary-btn full">Submit for review <ArrowRight size={16}/></button></form><div className="panel"><h3>Your products</h3>{mine.length?mine.map(p=><div className="mini-row" key={p._id}><img src={p.imageUrl||fallback} alt=""/><div><b>{p.title}</b><small>{money(p.price)} · {p.stock} in stock</small></div><span className={`status ${p.status}`}>{p.status}</span></div>):<p className="muted">Your products will appear here.</p>}</div></div><div className="panel order-panel"><h3>Recent orders</h3>{orders.length?orders.map(o=><div className="mini-row" key={o._id}><div><b>Order #{o._id.slice(-7).toUpperCase()}</b><small>{o.items.map(i=>i.title).join(', ')}</small></div><strong>{money(o.items.reduce((s,i)=>s+i.unitPrice*i.quantity,0))}</strong><span className="status">{o.status}</span></div>):<p className="muted">No orders yet.</p>}</div></section>;
}

function AdminPanel({user,onLogin,notify}) {
  const [stats,setStats]=useState(null),[sellers,setSellers]=useState([]),[products,setProducts]=useState([]),[users,setUsers]=useState([]);
  const load=async()=>{try{const [a,b,c,d]=await Promise.all([api('/admin/overview'),api('/admin/seller-requests'),api('/admin/products'),api('/admin/users')]);setStats(a);setSellers(b.sellers);setProducts(c.products);setUsers(d.users);}catch(e){notify(e.message);}};
  useEffect(()=>{if(user?.role==='admin')load();},[user]);
  if(!user)return <SignInPrompt onLogin={onLogin} title="Admin access" text="Sign in with an administrator account to manage the marketplace."/>;
  if(user.role!=='admin')return <SignInPrompt onLogin={onLogin} title="Restricted area" text="This workspace is only available to administrators."/>;
  const decide=async(path,body)=>{try{const d=await api(path,{method:'PATCH',body:JSON.stringify(body)});notify(d.message);load();}catch(e){notify(e.message);}};
  return <section className="dashboard section-wrap"><div className="eyebrow">MARKETPLACE CONTROL</div><h2>Admin <em>overview.</em></h2>{stats&&<div className="dash-stats">{[['Users',stats.users],['Sellers',stats.sellers],['Products',stats.products],['Orders',stats.orders],['Order value',money(stats.revenue)]].map(([k,v])=><div className="stat-card" key={k}><span>{k}</span><b>{v}</b></div>)}</div>}<div className="admin-grid"><div className="panel"><h3>Seller requests <span className="count">{sellers.length}</span></h3>{sellers.map(s=><div className="mini-row" key={s._id}><div><b>{s.name}</b><small>{s.email}</small></div><button className="small-approve" onClick={()=>decide(`/admin/sellers/${s._id}`,{decision:'approve'})}>Approve</button><button className="small-reject" onClick={()=>decide(`/admin/sellers/${s._id}`,{decision:'reject'})}>Reject</button></div>)}{!sellers.length&&<p className="muted">No pending requests.</p>}</div><div className="panel"><h3>Product moderation <span className="count">{products.length}</span></h3>{products.map(p=><div className="mini-row" key={p._id}><img src={p.imageUrl||fallback} alt=""/><div><b>{p.title}</b><small>{p.seller?.name} · {money(p.price)}</small></div><button className="small-approve" onClick={()=>decide(`/admin/products/${p._id}`,{decision:'approve'})}>Approve</button><button className="small-reject" onClick={()=>decide(`/admin/products/${p._id}`,{decision:'reject'})}>Reject</button></div>)}{!products.length&&<p className="muted">No products waiting for review.</p>}</div></div><div className="panel"><h3>Accounts</h3>{users.map(u=><div className="mini-row" key={u._id}><div><b>{u.name}</b><small>{u.email} · {u.role}</small></div><span className={`status ${u.isActive?'active':'rejected'}`}>{u.isActive?'Active':'Disabled'}</span>{u.role!=='admin'&&<button className="small-reject" onClick={()=>decide(`/admin/users/${u._id}`,{isActive:!u.isActive})}>{u.isActive?'Disable':'Enable'}</button>}</div>)}</div></section>;
}

function AccountPanel({user,onLogin}) {
  const [orders,setOrders]=useState([]);
  useEffect(()=>{if(user?.role==='customer')api('/orders/mine').then(d=>setOrders(d.orders)).catch(()=>{});},[user]);
  if(!user)return <SignInPrompt onLogin={onLogin} title="Your account" text="Sign in to view your orders and account details."/>;
  return <section className="dashboard section-wrap"><div className="eyebrow">YOUR ACCOUNT</div><h2>Good to see you, <em>{user.name.split(' ')[0]}.</em></h2><div className="panel"><h3>Recent orders</h3>{orders.length?orders.map(o=><div className="mini-row" key={o._id}><div><b>Order #{o._id.slice(-7).toUpperCase()}</b><small>{o.items.map(i=>`${i.title} × ${i.quantity}`).join(', ')}</small></div><strong>{money(o.total)}</strong><span className="status">{o.status}</span></div>):<p className="muted">You haven't placed an order yet.</p>}</div></section>;
}
function SignInPrompt({onLogin,title,text}) { return <section className="dashboard section-wrap"><div className="panel status-panel"><ShieldCheck size={34}/><h2>{title}</h2><p>{text}</p><button className="primary-btn" onClick={onLogin}>Sign in <ArrowRight size={16}/></button></div></section>; }

export default App;
