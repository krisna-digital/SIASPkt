import { forwardRef } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../utils/cn.js'

const SIZES = { sm: 'btn-sm', lg: 'btn-lg' }

export const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size,
    block = false,
    loading = false,
    icon: Icon,
    iconOnly = false,
    className,
    children,
    type = 'button',
    disabled,
    ...props
  },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      type={type}
      className={cn(
        'btn',
        `btn-${variant}`,
        SIZES[size],
        block && 'btn-block',
        iconOnly && 'btn-icon',
        className,
      )}
      disabled={disabled || loading}
      data-loading={loading || undefined}
      whileTap={disabled || loading ? undefined : { scale: 0.975 }}
      transition={{ duration: 0.12 }}
      {...props}
    >
      {Icon ? <Icon className="icon" size={size === 'sm' ? 15 : 17} aria-hidden="true" /> : null}
      {children}
    </motion.button>
  )
})
