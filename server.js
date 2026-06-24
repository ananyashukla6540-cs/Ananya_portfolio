const express = require('express');
const { GoogleGenerativeAI } = require("@google/generative-ai");
const nodemailer = require('nodemailer');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'static')));
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

app.post('/api/ai', async (req,res)=>{

try{

const {message}=req.body;

const model = genAI.getGenerativeModel({
model:"gemini-2.0-flash"
});


const result = await model.generateContent(
`
You are Ananya's portfolio AI assistant.

Answer questions about Ananya's:
- skills
- projects
- education
- experience

Question:
${message}
`
);


res.json({
reply: result.response.text()
});


}catch(error){

console.log(error);

res.status(500).json({
reply:"AI is not working right now."
});

}

});

// Serve index.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'templates', 'index.html'));
});

// Contact form API
app.post('/api/contact', async (req, res) => {
  const { name, email, message } = req.body;

  // Basic validation
  if (!name || !email || !message) {
    return res.status(400).json({ success: false, error: 'All fields are required.' });
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ success: false, error: 'Invalid email address.' });
  }

  // Save to contacts.json locally (always works, no SMTP needed)
  const entry = { name, email, message, date: new Date().toISOString() };
  const filePath = path.join(__dirname, 'contacts.json');
  let contacts = [];
  if (fs.existsSync(filePath)) {
    try { contacts = JSON.parse(fs.readFileSync(filePath, 'utf8')); } catch {}
  }
  contacts.push(entry);
  fs.writeFileSync(filePath, JSON.stringify(contacts, null, 2));

  // Try sending email (optional — only works if .env is configured)
  if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    try {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
      });
      await transporter.sendMail({
        from: `"Portfolio Contact" <${process.env.EMAIL_USER}>`,
        to: process.env.EMAIL_USER,
        subject: `New message from ${name}`,
        html: `
          <h2>New Portfolio Message</h2>
          <p><strong>Name:</strong> ${name}</p>
          <p><strong>Email:</strong> ${email}</p>
          <p><strong>Message:</strong><br>${message.replace(/\n/g, '<br>')}</p>
          <p><small>Received: ${new Date().toLocaleString()}</small></p>
        `
      });
      console.log(`✉️  Email sent for message from ${name}`);
    } catch (err) {
      console.warn('Email send failed (saved locally):', err.message);
    }
  }

  console.log(`📩 New contact saved: ${name} <${email}>`);
  return res.json({ success: true, message: 'Message received! I will get back to you soon.' });
});

// View all saved contacts (useful for development)
app.get('/api/contacts', (req, res) => {
  const filePath = path.join(__dirname, 'contacts.json');
  if (!fs.existsSync(filePath)) return res.json([]);
  try {
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    res.json(data);
  } catch {
    res.json([]);
  }
});

app.listen(PORT, () => {
  console.log(`\n🚀 Portfolio running at http://localhost:${PORT}\n`);
});
