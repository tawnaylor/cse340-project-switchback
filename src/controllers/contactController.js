import * as Contact from '../models/contactModel.js';

export function show(req, res) {
  const u = req.user;
  res.render('pages/contact', {
    title: 'Contact us',
    values: u ? { name: `${u.first_name} ${u.last_name}`, email: u.email } : {},
  });
}

export async function submit(req, res) {
  const { name, email, subject, message } = req.body;
  await Contact.create({ userId: req.user?.id ?? null, name, email, subject, message });
  req.flash('success', 'Thanks! We got your message and will reply soon.');
  res.redirect('/contact');
}
