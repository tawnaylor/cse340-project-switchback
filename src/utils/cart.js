export function cartCount(req) {
  return (req.session.cart ?? []).reduce((total, item) => total + item.quantity, 0);
}
