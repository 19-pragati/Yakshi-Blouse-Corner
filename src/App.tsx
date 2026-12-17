import { lazy } from 'react'
import { createBrowserRouter, createHashRouter, Navigate, RouterProvider, useParams } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { PreferencesProvider } from '@/lib/preferences'
import { AuthProvider } from '@/lib/auth'
import { CartProvider } from '@/lib/cart'
import { supabaseConfigured } from '@/lib/supabase'
import { Layout } from '@/components/layout/Layout'
import { RouteError } from '@/components/layout/RouteError'
import Home from '@/pages/Home'

// Route-based code splitting keeps the first load small on slow connections.
const Shop = lazy(() => import('@/pages/Shop'))
const Product = lazy(() => import('@/pages/Product'))
const CartPage = lazy(() => import('@/pages/CartPage'))
const Checkout = lazy(() => import('@/pages/Checkout'))
const OrderPage = lazy(() => import('@/pages/Order'))
const Invoice = lazy(() => import('@/pages/Invoice'))
const Track = lazy(() => import('@/pages/Track'))
const Wishlist = lazy(() => import('@/pages/Wishlist'))
const Account = lazy(() => import('@/pages/Account'))
const ResetPassword = lazy(() => import('@/pages/Account').then((m) => ({ default: m.ResetPassword })))
const CmsPage = lazy(() => import('@/pages/Content').then((m) => ({ default: m.CmsPage })))
const Faq = lazy(() => import('@/pages/Content').then((m) => ({ default: m.Faq })))
const Contact = lazy(() => import('@/pages/Content').then((m) => ({ default: m.Contact })))
const CollectionsIndex = lazy(() => import('@/pages/Content').then((m) => ({ default: m.CollectionsIndex })))
const NotFound = lazy(() => import('@/pages/Content').then((m) => ({ default: m.NotFound })))
const AdminApp = lazy(() => import('@/pages/admin/AdminApp'))
const PhotoSearch = lazy(() => import('@/pages/PhotoSearch'))
const Visit = lazy(() => import('@/pages/Visit'))
const TryOn = lazy(() => import('@/pages/TryOn'))

function CollectionRedirect() {
  const { slug } = useParams()
  return <Navigate to={`/shop?collection=${slug}`} replace />
}

// The hosted preview lives inside a page that can't change its path, so it navigates with the URL hash.
const createRouter = import.meta.env.VITE_PREVIEW === '1' ? createHashRouter : createBrowserRouter
const router = createRouter([
  {
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/shop', element: <Shop /> },
      { path: '/collections', element: <CollectionsIndex /> },
      { path: '/collections/:slug', element: <CollectionRedirect /> },
      { path: '/product/:slug', element: <Product /> },
      { path: '/cart', element: <CartPage /> },
      { path: '/checkout', element: <Checkout /> },
      { path: '/order/:number', element: <OrderPage /> },
      { path: '/order/:number/invoice', element: <Invoice /> },
      { path: '/track', element: <Track /> },
      { path: '/wishlist', element: <Wishlist /> },
      { path: '/account', element: <Account /> },
      { path: '/account/reset', element: <ResetPassword /> },
      { path: '/page/:slug', element: <CmsPage /> },
      { path: '/faq', element: <Faq /> },
      { path: '/contact', element: <Contact /> },
      { path: '/photo-search', element: <PhotoSearch /> },
      { path: '/visit', element: <Visit /> },
      { path: '/try-on', element: <TryOn /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  { path: '/admin/*', element: <AdminApp />, errorElement: <RouteError /> },
])

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (count, err) => count < 2 && !/permission|not authorised|JWT/i.test(String((err as Error)?.message)),
      retryDelay: (n) => Math.min(1000 * 2 ** n, 6000),
      refetchOnWindowFocus: false,
    },
  },
})

export default function App() {
  if (!supabaseConfigured) {
    return <p style={{ padding: 32, fontFamily: 'serif' }}>Site configuration is missing (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY). See docs/DEPLOYMENT.md.</p>
  }
  return (
    <QueryClientProvider client={queryClient}>
      <PreferencesProvider>
        <AuthProvider>
          <CartProvider>
            <RouterProvider router={router} />
            <Toaster position="bottom-center" toastOptions={{ className: 'font-sans', style: { background: '#3f171c', color: '#fff8ee', border: 'none', borderRadius: 2 } }} />
          </CartProvider>
        </AuthProvider>
      </PreferencesProvider>
    </QueryClientProvider>
  )
}
