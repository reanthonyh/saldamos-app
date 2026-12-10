import { useCallback, useEffect, useState } from 'react'
import Inicio from './screens/Inicio/Inicio'
import GroupNotFound from './components/groups/GroupNotFound/GroupNotFound'

type Route = {
  path: string
  element: React.ComponentType<{ navigate: (to: string) => void }>
}

const routes: Route[] = [
  { path: '/', element: Inicio },
]

function findRoute(pathname: string) {
  return routes.find((route) => route.path === pathname)
}

export default function Router() {
  const [pathname, setPathname] = useState(window.location.pathname)

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigate = useCallback(
    (to: string) => {
      window.history.pushState({}, '', to)
      setPathname(to)
    },
    [],
  )

  const route = findRoute(pathname)
  if (!route) {
    return <GroupNotFound />
  }
  return <route.element navigate={navigate} />
}
