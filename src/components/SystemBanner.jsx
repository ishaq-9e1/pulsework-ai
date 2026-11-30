
import { useState, useEffect } from 'react'
import { Activity, CheckCircle, AlertTriangle } from 'lucide-react'

function SystemBanner() {
  const [currentTime, setCurrentTime] = useState(new Date())
  const [systemStatus, setSystemStatus] = useState('operational')

  const appName = 'PulseWorks AI'
  const environment = import.meta.env.MODE

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  const statusMessage = {
    operational: 'All systems operational',
    maintenance: 'System maintenance in progress',
    error: 'System requires attention'
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-slate-950 px-6 py-3 text-sm text-white">

      <div className="flex items-center gap-3">
        <Activity className="text-violet-400" />

        <span className="font-semibold">
          {appName}
        </span>

        <span className="rounded-md bg-white/10 px-2 py-1 text-xs uppercase">
          {environment}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-4">

        <div className="flex items-center gap-2">
          {systemStatus === 'operational' ? (
            <CheckCircle className="text-green-400" size={16} />
          ) : (
            <AlertTriangle className="text-yellow-400" size={16} />
          )}

          <span>
            {statusMessage[systemStatus]}
          </span>
        </div>

        <span>
          {currentTime.toLocaleString()}
        </span>

      </div>
    </div>
  )
}

export default SystemBanner
