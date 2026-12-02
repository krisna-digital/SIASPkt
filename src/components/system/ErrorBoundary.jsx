import { Component } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Button } from '../ui/Button.jsx'

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) console.error('Kesalahan aplikasi:', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="state-page">
          <span className="state-icon" aria-hidden="true">
            <AlertTriangle size={30} />
          </span>
          <h1>Terjadi kesalahan pada halaman</h1>
          <p>
            Muat ulang halaman untuk mencoba lagi. Bila masalah berlanjut, hubungi pengelola aplikasi dan
            sertakan waktu kejadian.
          </p>
          <div className="row">
            <Button icon={RefreshCw} onClick={() => window.location.reload()}>
              Muat ulang
            </Button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
