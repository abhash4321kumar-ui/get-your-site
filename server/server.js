require('dotenv').config();
const path = require('path');
const express = require('express');
const nodemailer = require('nodemailer');
const cors = require('cors'); 

let PORT = 8080;

const app = express();
const root = path.join(__dirname, '..');
const site = path.join(root, 'vistara-html.wpthemeverse.com');

// Live Server (port 5500) se request allow karne ke liye
app.use(cors());

// Sirf website aur img folder public hain
app.use('/img', express.static(path.join(root, 'img')));
app.use(express.static(site));
app.get('/', (req, res) => res.sendFile(path.join(site, 'home-page-2.html')));

app.use(express.json({ limit: '10kb' }));

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { 
    user: process.env.EMAIL_USER, 
    pass: process.env.EMAIL_PASS 
  },
});

// User ka text email HTML me safe rahe
const clean = (value) =>
  String(value || '').trim().slice(0, 1000).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Spam limit
const hits = new Map();
function limit(req, res, next) {
  const now = Date.now();
  const recent = (hits.get(req.ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (recent.length >= 5) {
    return res.status(429).json({ error: 'try after sometime' });
  }
  hits.set(req.ip, [...recent, now]);
  next();
}

app.post('/api/enquiry', limit, async (req, res) => {
  const body = req.body || {};
  const { name, phone, email, service, message } = body;

  if (!name || !phone || !email) {
    return res.status(400).json({ error: 'Name, Phone aur Email is required' });
  }

  const rows = { Name: name, Phone: phone, Email: email, Service: service, Message: message };
  const html =
    '<div style="font-family:Arial,sans-serif;max-width:600px;border:1px solid #ddd;padding:20px;border-radius:8px">' +
    '<h2 style="color:#e31e24">Enquiry Data</h2>' +
    Object.entries(rows)
      .map(([label, value]) => `<p><strong>${label}:</strong> ${clean(value)}</p>`)
      .join('') +
    '</div>';

  try {
    await transporter.sendMail({
      // Sahi format: "Display Name" <email@gmail.com>
      from: `"Consigner Website" ${process.env.EMAIL_USER}`,
      to: process.env.MAIL_TO,
      replyTo: String(email),
      subject: `New Enquiry - ${String(name).slice(0, 80)}`,
      html,
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Mail Error:', error.message);
    res.status(500).json({ error: 'Email nahi ja paya' });
  }
});

app.listen(PORT, () => console.log(`Site chal rahi hai: http://localhost:${PORT}`));