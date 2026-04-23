const express = require('express');
const fs = require('fs');
const cors = require('cors');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('.')); // serve your HTML

const DB_FILE = './contacts.json';

// create db if not exists
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify([]));
}

// read contacts
function readContacts() {
  return JSON.parse(fs.readFileSync(DB_FILE));
}

// save contacts
function saveContacts(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// ---------- PUBLIC ROUTES ----------

// get all contacts
app.get('/api/contacts', (req, res) => {
  res.json(readContacts());
});

// add contact
app.post('/api/contacts', (req, res) => {
  let { name, phone } = req.body;

  if (!name || !phone) {
    return res.status(400).json({ error: "Missing fields" });
  }

  let contacts = readContacts();

  // prevent duplicates
  if (contacts.find(c => c.phone === phone)) {
    return res.status(400).json({ error: "Number already exists" });
  }

  const newContact = {
    id: crypto.randomUUID(),
    name,
    phone
  };

  contacts.push(newContact);
  saveContacts(contacts);

  res.json({ message: "Contact added successfully" });
});

// ---------- ADMIN ----------

const ADMIN_PASSWORD = "adminNexa2025";
let adminTokens = [];

// login
app.post('/api/admin/login', (req, res) => {
  const { password } = req.body;

  if (password === ADMIN_PASSWORD) {
    const token = crypto.randomBytes(16).toString('hex');
    adminTokens.push(token);
    res.json({ success: true, token });
  } else {
    res.json({ success: false });
  }
});

// verify
app.get('/api/admin/verify', (req, res) => {
  const token = req.headers['x-admin-token'];
  res.json({ valid: adminTokens.includes(token) });
});

// delete one contact
app.delete('/api/admin/contacts/:id', (req, res) => {
  const token = req.headers['x-admin-token'];
  if (!adminTokens.includes(token)) return res.sendStatus(403);

  let contacts = readContacts();
  contacts = contacts.filter(c => c.id !== req.params.id);
  saveContacts(contacts);

  res.json({ success: true });
});

// delete all
app.delete('/api/admin/delete-all', (req, res) => {
  const token = req.headers['x-admin-token'];
  if (!adminTokens.includes(token)) return res.sendStatus(403);

  saveContacts([]);
  res.json({ success: true });
});

// download VCF
app.get('/api/admin/download-vcf', (req, res) => {
  const token = req.headers['x-admin-token'];
  if (!adminTokens.includes(token)) return res.sendStatus(403);

  const contacts = readContacts();

  let vcf = '';
  contacts.forEach(c => {
    vcf += `BEGIN:VCARD\nVERSION:3.0\nFN:${c.name}\nTEL:${c.phone}\nEND:VCARD\n`;
  });

  res.setHeader('Content-Disposition', 'attachment; filename="nexa_contacts.vcf"');
  res.setHeader('Content-Type', 'text/vcard');
  res.send(vcf);
});

// ---------- START ----------
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});