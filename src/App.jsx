import { lazy, Suspense, useEffect } from 'react'
import { Routes, Route } from 'react-router'
import AppShell from './components/layout/AppShell'
import LoadingSpinner from './components/shared/LoadingSpinner'
import { useUIStore } from './stores/useUIStore'

const Dashboard = lazy(() => import('./routes/Dashboard'))
const CollectionPage = lazy(() => import('./routes/CollectionPage'))
const MetaDecksPage = lazy(() => import('./routes/MetaDecksPage'))
const DeckDetailPage = lazy(() => import('./routes/DeckDetailPage'))
const DeckBuilderPage = lazy(() => import('./routes/DeckBuilderPage'))
const ScannerPage = lazy(() => import('./routes/ScannerPage'))
const ImportPage = lazy(() => import('./routes/ImportPage'))

function App() {
  const theme = useUIStore((s) => s.theme)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route
          index
          element={
            <Suspense fallback={<LoadingSpinner size="lg" />}>
              <Dashboard />
            </Suspense>
          }
        />
        <Route
          path="collection"
          element={
            <Suspense fallback={<LoadingSpinner size="lg" />}>
              <CollectionPage />
            </Suspense>
          }
        />
        <Route
          path="decks"
          element={
            <Suspense fallback={<LoadingSpinner size="lg" />}>
              <MetaDecksPage />
            </Suspense>
          }
        />
        <Route
          path="decks/:source/:id"
          element={
            <Suspense fallback={<LoadingSpinner size="lg" />}>
              <DeckDetailPage />
            </Suspense>
          }
        />
        <Route
          path="builder"
          element={
            <Suspense fallback={<LoadingSpinner size="lg" />}>
              <DeckBuilderPage />
            </Suspense>
          }
        />
        <Route
          path="scanner"
          element={
            <Suspense fallback={<LoadingSpinner size="lg" />}>
              <ScannerPage />
            </Suspense>
          }
        />
        <Route
          path="import"
          element={
            <Suspense fallback={<LoadingSpinner size="lg" />}>
              <ImportPage />
            </Suspense>
          }
        />
      </Route>
    </Routes>
  )
}

export default App
