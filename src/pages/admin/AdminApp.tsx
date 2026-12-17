import { lazy, Suspense, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Boxes, ExternalLink, FileText, FolderTree, Image as ImageIcon, LayoutDashboard, LogOut, Menu, Package, Settings, ShoppingCart, Users } from 'lucide-react'
import { Toaster } from 'sonner'
import { useAuth } from '@/lib/auth'
import { useMeta } from '@/hooks/useMeta'
import { cn } from '@/lib/format'
import type { StaffRole } from '@/lib/types'
import { Emblem, Logo } from '@/components/layout/Logo'
import { PageLoader } from '@/components/layout/PageLoader'
import { Sheet } from '@/components/ui/sheet'
import { AuthForm } from '@/pages/Account'

const Dashboard = lazy(() => import('./Dashboard'))
const Products = lazy(() => import('./Products'))
const ProductEditor = lazy(() => import('./ProductEditor'))
const Orders = lazy(() => import('./Orders'))
const OrderDetail = lazy(() => import('./OrderDetail'))
const Inventory = lazy(() => import('./Inventory'))
const Taxonomy = lazy(() => import('./Taxonomy'))
const Banners = lazy(() => import('./Banners'))
const SettingsPage = lazy(() => import('./SettingsPage'))
const Pages = lazy(() => import('./Pages'))
const Staff = lazy(() => import('./Staff'))

const NAV: { to: string; label: string; icon: typeof Package; roles: StaffRole[] }[] = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, roles: ['product_manager', 'order_manager', 'support'] },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingCart, roles: ['order_manager', 'support'] },
  { to: '/admin/products', label: 'Products', icon: Package, roles: ['product_manager'] },
  { to: '/admin/inventory', label: 'Stock', icon: Boxes, roles: ['product_manager', 'order_manager'] },
  { to: '/admin/categories', label: 'Categories & collections', icon: FolderTree, roles: ['product_manager'] },
  { to: '/admin/banners', label: 'Homepage banners', icon: ImageIcon, roles: ['product_manager'] },
  { to: '/admin/pages', label: 'Policies & pages', icon: FileText, roles: ['owner'] },
  { to: '/admin/settings', label: 'Shop settings', icon: Settings, roles: ['owner'] },
  { to: '/admin/staff', label: 'Staff access', icon: Users, roles: ['owner'] },
]

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const { can } = useAuth()
  return (
    <nav aria-label="Admin">
      <ul className="flex flex-col gap-1">
        {NAV.filter((n) => can(...n.roles)).map(({ to, label, icon: Icon }) => (
          <li key={to}><NavLink to={to} end={to === '/admin'} onClick={onNavigate}
            className={({ isActive }) => cn('flex h-11 items-center gap-3 rounded-[2px] px-3 text-sm font-medium', isActive ? 'bg-wine-700 text-ivory' : 'text-ink hover:bg-sand')}>
            <Icon className="size-[18px]" aria-hidden />{label}</NavLink></li>
        ))}
      </ul>
    </nav>
  )
}

export default function AdminApp() {
  const { user, loading, isStaff, signOut, roles } = useAuth()
  const [menu, setMenu] = useState(false)
  const location = useLocation()
  useMeta({ title: 'Boutique admin', noindex: true })

  if (loading) return <PageLoader />
  if (!user) return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-sand px-4 py-12">
      <Link to="/" aria-label="Yakshi’s Blouse Corner — back to the shop"><Emblem variant="large" className="mb-6 w-44 md:w-52" /></Link>
      <div className="w-full max-w-md border border-line bg-ivory p-8">
        <h1 className="mb-6 text-center text-3xl text-wine-900">Boutique admin</h1>
        <AuthForm next={location.pathname} staff />
      </div>
      <Link to="/" className="mt-6 text-sm text-ink-muted underline">Back to the shop</Link>
    </div>
  )
  if (!isStaff) return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-sand px-4 text-center">
      <Logo />
      <h1 className="text-3xl text-wine-900">This area is for boutique staff</h1>
      <p className="max-w-md text-ink-muted">You’re signed in as {user.email}, which doesn’t have admin access. If you work at the boutique, ask the owner to add you under Staff access.</p>
      <div className="flex gap-3"><Link to="/" className="flex h-11 items-center bg-wine-700 px-5 text-sm text-ivory">Go to shop</Link><button onClick={signOut} className="h-11 border border-wine-700 px-5 text-sm text-wine-700">Sign out</button></div>
    </div>
  )

  return (
    <div className="min-h-dvh bg-[#fbf7f1]">
      <a href="#admin-main" className="sr-only-focusable fixed left-4 top-4 z-[60] bg-wine-700 px-4 py-3 text-ivory">Skip to content</a>
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-ivory px-4 lg:hidden">
        <button type="button" onClick={() => setMenu(true)} className="flex size-11 items-center justify-center rounded-full hover:bg-sand" aria-label="Open admin menu"><Menu className="size-6" aria-hidden /></button>
        <Logo />
      </header>
      <div className="flex">
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 overflow-y-auto border-r border-line bg-ivory p-5 lg:flex">
          <Logo />
          <p className="text-xs uppercase tracking-[0.18em] text-gold-ink">Admin · {roles.map((r) => r.replace('_', ' ')).join(', ')}</p>
          <Nav />
          <div className="mt-auto flex flex-col gap-1 text-sm">
            <a href="/" target="_blank" rel="noopener" className="flex h-10 items-center gap-2 px-3 text-ink-muted hover:text-wine-700"><ExternalLink className="size-4" aria-hidden />View shop</a>
            <button type="button" onClick={signOut} className="flex h-10 items-center gap-2 px-3 text-ink-muted hover:text-wine-700"><LogOut className="size-4" aria-hidden />Sign out</button>
          </div>
        </aside>
        <main id="admin-main" tabIndex={-1} className="min-w-0 flex-1 p-4 focus:outline-none md:p-8">
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route index element={<Dashboard />} />
              <Route path="products" element={<Products />} />
              <Route path="products/new" element={<ProductEditor />} />
              <Route path="products/:id" element={<ProductEditor />} />
              <Route path="orders" element={<Orders />} />
              <Route path="orders/:id" element={<OrderDetail />} />
              <Route path="inventory" element={<Inventory />} />
              <Route path="categories" element={<Taxonomy />} />
              <Route path="banners" element={<Banners />} />
              <Route path="pages" element={<Pages />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="staff" element={<Staff />} />
              <Route path="reports" element={<Navigate to="/admin" replace />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Routes>
          </Suspense>
        </main>
      </div>
      <Sheet open={menu} onOpenChange={setMenu} side="left" title="Admin menu">
        <div className="flex flex-col gap-6 p-5"><Nav onNavigate={() => setMenu(false)} />
          <div className="flex flex-col gap-1 border-t border-line pt-4 text-sm">
            <a href="/" className="flex h-11 items-center gap-2 px-3"><ExternalLink className="size-4" aria-hidden />View shop</a>
            <button type="button" onClick={signOut} className="flex h-11 items-center gap-2 px-3"><LogOut className="size-4" aria-hidden />Sign out</button>
          </div></div>
      </Sheet>
      <Toaster position="top-center" />
    </div>
  )
}

export function AdminHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-3xl text-wine-900 md:text-4xl">{title}</h1>{description && <p className="mt-1 max-w-2xl text-sm text-ink-muted">{description}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Panel({ title, children, className, actions }: { title?: string; children: React.ReactNode; className?: string; actions?: React.ReactNode }) {
  return (
    <section className={cn('border border-line bg-ivory p-5 md:p-6', className)}>
      {(title || actions) && <div className="mb-5 flex items-center justify-between gap-3">{title && <h2 className="font-sans text-base font-semibold">{title}</h2>}{actions}</div>}
      {children}
    </section>
  )
}
