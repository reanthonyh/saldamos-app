
import Router from './router'
import Footer from './components/layout/Footer/Footer'
import Navbar from './components/layout/Navbar/Navbar'

export default function App() {
  return (
    <div className="flex min-h-svh flex-col bg-[var(--bg)] text-[var(--text)]">
      <Navbar />
      <div className="flex-1">
        <Router />
      </div>
      <Footer />
    </div>
  )
}
