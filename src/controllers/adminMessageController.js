import { matchedData } from 'express-validator';
import * as Contact from '../models/contactModel.js';
import { AppError } from '../utils/AppError.js';

async function load(req) {
  const message = await Contact.findById(req.params.id);
  if (!message) throw new AppError('We could not find that message.', 404);
  return message;
}

export async function list(req, res) {
  const { status } = matchedData(req, { locations: ['query'] });
  const filter = ['received', 'replied', 'closed'].includes(status) ? status : '';
  res.render('admin/messages', { title: 'Contact inbox', messages: await Contact.list(filter), filter });
}

export async function show(req, res) {
  res.render('admin/message', { title: 'Message', message: await load(req) });
}

export async function reply(req, res) {
  const message = await load(req);
  await Contact.reply(message.id, req.user.id, req.body.reply);
  req.flash('success', 'Reply saved and message marked replied.');
  res.redirect(`/admin/messages/${message.id}`);
}

export async function close(req, res) {
  const message = await load(req);
  await Contact.close(message.id);
  req.flash('success', 'Message closed.');
  res.redirect('/admin/messages');
}
