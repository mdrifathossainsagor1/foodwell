process.env.NODE_ENV = 'production'
process.env.VITE_USER_NODE_ENV = 'production'

const { build } = await import('vite')
await build()
