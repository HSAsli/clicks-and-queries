import type { Access } from 'payload'

/** Any authenticated admin user. */
export const isAdmin: Access = ({ req: { user } }) => Boolean(user)

/** Public visitors can only read published documents; signed-in admins see everything. */
export const publishedOrAdmin: Access = ({ req: { user } }) => {
  if (user) return true

  return {
    _status: {
      equals: 'published',
    },
  }
}
