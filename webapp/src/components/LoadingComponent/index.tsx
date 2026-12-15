type LoadingComponentProps = {
  message?: string
  className?: string
}

export function LoadingComponent({ message = 'Loading...', className = '' }: LoadingComponentProps) {
  return (
    <div className={`loading-component ${className}`.trim()} role="status" aria-live="polite">
      <span className="loading-spinner" aria-hidden="true" />
      <span>{message}</span>
    </div>
  )
}