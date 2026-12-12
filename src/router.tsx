import { useCallback, useEffect, useState } from 'react'
import HomePage from './pages/HomePage'
import GroupPage from './pages/GroupPage'
import GroupNotFound from './components/groups/GroupNotFound/GroupNotFound'

const GROUP_ROUTE = /^\/g\/([^/]+)\/?$/

function decodeGroupCode(pathname: string): string | null {
  const match = GROUP_ROUTE.exec(pathname)
  if (!match) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return null
  }
}

export default function Router() {
  const [pathname, setPathname] = useState(window.location.pathname)

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigate = useCallback((to: string) => {
    window.history.pushState({}, '', to)
    setPathname(to)
  }, [])

  if (pathname === '/' || pathname === '') {
    return <HomePage navigate={navigate} />
  }

  const groupCode = decodeGroupCode(pathname)
  if (groupCode) {
    return <GroupPage code={groupCode} key={groupCode} navigate={navigate} />
  }

  return <GroupNotFound />
}
