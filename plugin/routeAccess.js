// Access levels for this plugin's routes. Signal K server treats every route
// a plugin registers on its router as admin-only unless the route is
// registered through router.access('readonly' | 'readwrite') (Signal K
// server 2.31.0 and later). GET routes are readonly; POST routes are
// readwrite, since they spend UPCItemDB/SerpApi quota. GET
// /identify/manual/fetch is readwrite too: it makes the server fetch an
// arbitrary http(s) URL. Creating items in signalk-stowage-mgmt needs
// Read/Write anyway.
const METHODS = ['get', 'post', 'put', 'patch', 'delete']
const READWRITE_GETS = new Set(['/identify/manual/fetch'])

function accessLevel (method, path) {
  if (method.toUpperCase() !== 'GET' || READWRITE_GETS.has(path)) return 'readwrite'
  return 'readonly'
}

// Wraps the router passed to registerWithRouter so the route modules can keep
// calling router.get/post/... Servers without router.access() get the plain
// router, where every route is admin-only.
function withRouteAccess (router) {
  const hasAccess = typeof router.access === 'function'
  const wrapped = {
    use (...args) {
      router.use(...args)
      return wrapped
    }
  }
  for (const method of METHODS) {
    wrapped[method] = (path, ...handlers) => {
      if (hasAccess) router.access(accessLevel(method, path))[method](path, ...handlers)
      else router[method](path, ...handlers)
      return wrapped
    }
  }
  return wrapped
}

module.exports = { withRouteAccess, accessLevel }
