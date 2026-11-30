
import { cn } from '../../lib/utils'

export function Card({ className, ...props }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-white/10 bg-slate-900 text-white shadow-xl',
        className
      )}
      {...props}
    />
  )
}

export function CardHeader({ className, ...props }) {
  return (
    <div className={cn('flex flex-col space-y-2 p-6', className)} {...props} />
  )
}

export function CardTitle({ className, ...props }) {
  return (
    <h3 className={cn('text-xl font-bold', className)} {...props} />
  )
}

export function CardContent({ className, ...props }) {
  return (
    <div className={cn('p-6 pt-0', className)} {...props} />
  )
}
