const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');

const app = express();
const port = 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: false }));

// Serve static files (HTML, CSS, JS)
app.use(express.static(path.join(__dirname, 'client')));

// PostgreSQL DB connection
const pool = new Pool({
  user: 'postgres',
  host: '0.0.0.0',
  database: 'mydb',
  password: 'password',
  port: 5432,
});


// 🔐 LOGIN (Admin or Customer)
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (result.rows.length === 0 || result.rows[0].password !== password) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const user = result.rows[0];
    res.json({
      message: user.full_name,
      user_id: user.user_id,
      role: user.role
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});


// ➕ CREATE User (Registration)
app.post('/user', async (req, res) => {
  const {
    full_name,
    email,
    password,
    role,
    dob,
    phone_number,
    address
  } = req.body;

  try {
    const result = await pool.query(
      `INSERT INTO users 
        (full_name, email, password, role, dob, phone_number, address, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING full_name, email, role`,
      [full_name, email, password, role, dob, phone_number, address, true]
    );

    res.status(201).json(result.rows[0]);  // Send user summary back
  } catch (err) {
    console.error('User creation error:', err.message); // show error reason
    res.status(500).json({ message: 'User creation failed' });
  }
});




// 📄 GET All Users
app.get('/users', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM users ORDER BY user_id');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});


// 👤 GET User by ID
app.get('/user/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('SELECT * FROM users WHERE user_id = $1', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});


// ✏️ UPDATE User
app.put('/user/:id', async (req, res) => {
  const { id } = req.params;
  const { full_name, email, dob, phone_number, address } = req.body;
  try {
    const result = await pool.query(
      `UPDATE users 
       SET full_name = $1, email = $2, dob = $3, phone_number = $4, address = $5 
       WHERE user_id = $6 
       RETURNING *`,
      [full_name, email, dob, phone_number, address, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});


// ❌ DELETE User
app.delete('/user/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('DELETE FROM users WHERE user_id = $1 RETURNING *', [id]);
    if (result.rowCount > 0) {
      res.json({ message: `User ID ${id} deleted` });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});


// 📦 Rentals (optional for dashboard)
app.get('/rentals/user/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      'SELECT * FROM rentals WHERE user_id = $1 ORDER BY pickup_time DESC',
      [id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch rentals' });
  }
});


app.delete('/user', async (req, res) => {
  const { email } = req.body;
  try {
    const result = await pool.query('DELETE FROM users WHERE email = $1 RETURNING *', [email]);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({ message: `User ${email} deleted.` });
  } catch (err) {
    console.error('Delete error:', err);
    res.status(500).send('Server error');
  }
});

/// GET all scooters
app.get('/api/scooters', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM scooters ORDER BY scooter_id');
    res.json(result.rows);
  } catch (err) {
    console.error('Fetch scooters error:', err);
    res.status(500).json({ message: 'Failed to load scooters' });
  }
});

// UPDATE scooter status
app.put('/api/scooters/:id', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  try {
    await pool.query(
      'UPDATE scooters SET status = $1, last_updated = CURRENT_TIMESTAMP WHERE scooter_id = $2',
      [status, id]
    );
    res.json({ message: `Scooter status updated to "${status}"` });
  } catch (err) {
    console.error('Update error:', err);
    res.status(500).json({ message: 'Update failed' });
  }
});

app.get('/api/terminals', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM terminals');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load terminals' });
  }
});

app.get('/api/terminals/:id/scooters', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      'SELECT * FROM scooters WHERE terminal_id = $1',
      [id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load scooters for terminal' });
  }
});

app.put('/api/scooters/:id/assign-terminal', async (req, res) => {
  const { id } = req.params;
  const { terminal_id } = req.body;
  try {
    await pool.query(
      'UPDATE scooters SET terminal_id = $1, last_updated = CURRENT_TIMESTAMP WHERE scooter_id = $2',
      [terminal_id, id]
    );
    res.json({ message: 'Scooter assigned to terminal successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to assign scooter' });
  }
});

// ADD new terminal
app.post('/api/terminals', async (req, res) => {
  const { name, address, phone_number, max_capacity } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO terminals (name, address, phone_number, max_capacity) VALUES ($1, $2, $3, $4) RETURNING *',
      [name, address, phone_number, max_capacity]
    );
    res.status(201).json({ message: 'Terminal added successfully', terminal: result.rows[0] });
  } catch (err) {
    console.error('Add terminal error:', err);
    res.status(500).json({ message: 'Failed to add terminal' });
  }
});

app.post('/api/terminals', async (req, res) => {
  const { name, address, phone_number, max_capacity } = req.body;
  try {
    await pool.query(
      'INSERT INTO terminals (name, address, phone_number, max_capacity) VALUES ($1, $2, $3, $4)',
      [name, address, phone_number, max_capacity]
    );
    res.json({ message: 'Terminal saved successfully' });
  } catch (err) {
    console.error('Insert terminal error:', err);
    res.status(500).json({ message: 'Failed to save terminal' });
  }
});

// UPDATE terminal
app.put('/api/terminals/:id', async (req, res) => {
  const { id } = req.params;
  const { name, address, phone_number, max_capacity } = req.body;

  try {
    await pool.query(
      'UPDATE terminals SET name = $1, address = $2, phone_number = $3, max_capacity = $4 WHERE terminal_id = $5',
      [name, address, phone_number, max_capacity, id]
    );
    res.json({ message: 'Terminal updated successfully' });
  } catch (err) {
    console.error('Update terminal error:', err);
    res.status(500).json({ message: 'Failed to update terminal' });
  }
});

// GET all sponsors
app.get('/api/sponsors', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM sponsors');
    res.json(result.rows);
  } catch (err) {
    console.error('Sponsor fetch error:', err);
    res.status(500).json({ message: 'Failed to fetch sponsors' });
  }
});

// POST or PUT sponsor (shared handler based on sponsor_id)
app.post('/api/sponsors', async (req, res) => {
  const { sponsor_id, sponsor_name, company, contact_person, phone, address, sponsorship_start, sponsorship_end, fee } = req.body;

  try {
    if (sponsor_id) {
      await pool.query(
        `UPDATE sponsors SET sponsor_name=$1, company=$2, contact_person=$3, phone=$4, address=$5, sponsorship_start=$6, sponsorship_end=$7, fee=$8 WHERE sponsor_id=$9`,
        [sponsor_name, company, contact_person, phone, address, sponsorship_start, sponsorship_end, fee, sponsor_id]
      );
      res.json({ message: 'Sponsor updated successfully' });
    } else {
      await pool.query(
        `INSERT INTO sponsors (sponsor_name, company, contact_person, phone, address, sponsorship_start, sponsorship_end, fee)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [sponsor_name, company, contact_person, phone, address, sponsorship_start, sponsorship_end, fee]
      );
      res.status(201).json({ message: 'Sponsor added successfully' });
    }
  } catch (err) {
    console.error('Sponsor save error:', err);
    res.status(500).json({ message: 'Failed to save sponsor' });
  }
});

// DELETE sponsor
app.delete('/api/sponsors/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM sponsors WHERE sponsor_id = $1', [req.params.id]);
    res.json({ message: 'Sponsor deleted' });
  } catch (err) {
    console.error('Delete sponsor error:', err);
    res.status(500).json({ message: 'Failed to delete sponsor' });
  }
});

// Assign sponsor to scooter
app.post('/api/scooter-sponsor', async (req, res) => {
  const { scooter_id, sponsor_id, start_date, end_date } = req.body;
  try {
    await pool.query(
      'INSERT INTO scooter_sponsors (scooter_id, sponsor_id, start_date, end_date) VALUES ($1, $2, $3, $4)',
      [scooter_id, sponsor_id, start_date, end_date]
    );
    res.json({ message: 'Sponsor assigned to scooter successfully' });
  } catch (err) {
    console.error('Assign sponsor to scooter failed', err);
    res.status(500).json({ message: 'Failed to assign sponsor' });
  }
});

// Assign sponsor to a terminal
app.post('/api/terminal-sponsor', async (req, res) => {
  const { terminal_id, sponsor_id, start_date, end_date } = req.body;
  try {
    await pool.query(
      'INSERT INTO terminal_sponsors (terminal_id, sponsor_id, start_date, end_date) VALUES ($1, $2, $3, $4)',
      [terminal_id, sponsor_id, start_date, end_date]
    );
    res.json({ message: 'Sponsor assigned to terminal successfully' });
  } catch (err) {
    console.error('Error assigning sponsor to terminal:', err);
    res.status(500).json({ message: 'Failed to assign sponsor' });
  }
});

// Add member
app.post('/api/members', async (req, res) => {
  const { full_name, email, phone, address, date_of_birth, payment_status, parent_id } = req.body;

  // Age logic
  const dob = new Date(date_of_birth);
  const age = new Date().getFullYear() - dob.getFullYear();

  let membership_type;
  if (age >= 14 && age <= 17) membership_type = 'child';
  else if (age >= 18 && age <= 64) membership_type = 'adult';
  else if (age >= 65 && age <= 70) membership_type = 'senior';
  else return res.status(400).json({ message: 'Age not eligible for membership (must be 14–70).' });

  const membership_status = 'active';

  try {
    await pool.query(
      `INSERT INTO members (full_name, email, phone, address, date_of_birth, membership_type, membership_status, payment_status, parent_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [full_name, email, phone, address, date_of_birth, membership_type, membership_status, payment_status, parent_id || null]
    );
    res.status(201).json({ message: 'Member registered successfully' });
  } catch (err) {
    console.error('Insert member error:', err);
    res.status(500).json({ message: 'Failed to register member' });
  }
});

app.get('/api/members', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM members ORDER BY member_id');
    res.json(result.rows);
  } catch (err) {
    console.error('Fetch members error:', err);
    res.status(500).json({ message: 'Failed to fetch members' });
  }
});

app.put('/api/members/:id', async (req, res) => {
  const { id } = req.params;
  const { full_name, email, phone, address, payment_status, membership_status } = req.body;

  try {
    await pool.query(
      `UPDATE members
       SET full_name = $1, email = $2, phone = $3, address = $4,
           payment_status = $5, membership_status = $6
       WHERE member_id = $7`,
      [full_name, email, phone, address, payment_status, membership_status, id]
    );
    res.json({ message: 'Member updated successfully' });
  } catch (err) {
    console.error('Update member error:', err);
    res.status(500).json({ message: 'Failed to update member' });
  }
});

app.delete('/api/members/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM members WHERE member_id = $1', [id]);
    res.status(200).json({ message: 'Member deleted successfully' });
  } catch (err) {
    console.error('Delete member error:', err);
    res.status(500).json({ message: 'Failed to delete member' });
  }
});

// In server.cjs
app.delete('/api/members/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const childCheck = await pool.query(
      'SELECT * FROM members WHERE parent_id = $1',
      [id]
    );
    if (childCheck.rows.length > 0) {
      return res.status(400).json({ message: 'Cannot delete. This member is a parent of another member.' });
    }

    await pool.query('DELETE FROM members WHERE member_id = $1', [id]);
    res.status(200).json({ message: 'Member deleted successfully' });
  } catch (err) {
    console.error('Delete member error:', err);
    res.status(500).json({ message: 'Failed to delete member' });
  }
});

// Customer login
app.post('/api/customers/register', async (req, res) => {
  const { full_name, email, phone, address, password } = req.body;

  if (!full_name || !email || !phone || !address || !password) {
    return res.status(400).json({ message: 'All fields are required.' });
  }

  try {
    const result = await pool.query(
      'INSERT INTO customers (full_name, email, phone, address, password) VALUES ($1, $2, $3, $4, $5)',
      [full_name, email, phone, address, password]
    );
    res.status(201).json({ message: 'Customer registered successfully.' });
  } catch (err) {
    console.error('Customer registration error:', err.message);
    res.status(500).json({ message: 'Failed to register customer.' });
  }
});


app.post('/api/customers/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query(
      'SELECT * FROM customers WHERE email = $1 AND password = $2',
      [email, password]
    );
    if (result.rows.length > 0) {
      res.json({ message: 'Login successful', user: result.rows[0] });
    } else {
      res.status(401).json({ message: 'Invalid credentials' });
    }
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get scooters
app.get('/api/scooters', async (req, res) => {
  const result = await pool.query('SELECT * FROM scooters WHERE status = \'available\'');
  res.json(result.rows);
});

// Get terminals
app.get('/api/terminals', async (req, res) => {
  const result = await pool.query('SELECT * FROM terminals');
  res.json(result.rows);
});

// GET all available scooters
app.get('/api/scooters', async (req, res) => {
  const result = await db.query("SELECT * FROM scooters WHERE status = 'available'");
  res.json(result.rows);
});

// POST: Book a scooter
app.post('/api/rent', async (req, res) => {
  const { userId, scooterId, terminalId, duration, paymentMethod } = req.body;
  
  await db.query("UPDATE scooters SET status = 'rented' WHERE scooter_id = $1", [scooterId]);

  const rental = await db.query(`
    INSERT INTO rentals (user_id, scooter_id, terminal_id, start_time, duration)
    VALUES ($1, $2, $3, NOW(), $4) RETURNING rental_id`, [userId, scooterId, terminalId, duration]);

  const cost = duration * (await getRateForScooter(scooterId));
  const bill = await db.query(`
    INSERT INTO bills (user_id, rental_id, amount, date)
    VALUES ($1, $2, $3, NOW()) RETURNING bill_id`, [userId, rental.rows[0].rental_id, cost]);

  await db.query(`
    INSERT INTO payments (bill_id, payment_mode, payment_date)
    VALUES ($1, $2, NOW())`, [bill.rows[0].bill_id, paymentMethod]);

  res.json({ success: true });
});

// GET companies
app.get('/api/service_companies', async (req, res) => {
  const result = await db.query('SELECT * FROM service_companies');
  res.json(result.rows);
});

// POST add company
app.post('/api/service_companies', async (req, res) => {
  const { name, contact_person, phone, address, contract_fee } = req.body;
  await db.query(
    `INSERT INTO service_companies (name, contact_person, phone, address, contract_fee)
     VALUES ($1, $2, $3, $4, $5)`,
    [name, contact_person, phone, address, contract_fee]
  );
  res.status(201).send('Added');
});

app.post('/api/payments', async (req, res) => {
  const { mode, date } = req.body;
  const customerId = req.session.userId; // from login session

  try {
    await db.query(
      `INSERT INTO payments (user_id, payment_date, payment_mode) VALUES ($1, $2, $3)`,
      [customerId, date, mode]
    );

    res.status(200).json({ success: true });
  } catch (err) {
    console.error('Payment Insert Error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/payments', async (req, res) => {
  const { bill_id, mode, payment_date, amount } = req.body;

  try {
    await db.query(
      `INSERT INTO payments (bill_id, payment_date, mode, amount)
       VALUES ($1, $2, $3, $4)`,
      [bill_id, payment_date, mode, amount]
    );

    // Optional: Mark the bill as paid
    await db.query(
      `UPDATE bills SET paid = TRUE WHERE bill_id = $1`,
      [bill_id]
    );

    res.status(200).json({ message: 'Payment recorded successfully' });
  } catch (err) {
    console.error('Payment error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

app.post('/api/rentals', async (req, res) => {
  try {
    const {
      user_id,
      scooter_id,
      terminal_id,
      pickup_time,
      return_time,
      duration_days,
      total_cost
    } = req.body;

    console.log('✅ Received rental data:', req.body);

    // Insert rental
    const rentalRes = await pool.query(
      `INSERT INTO rentals 
        (user_id, scooter_id, terminal_id, pickup_time, return_time, duration_days, total_cost, bill_generated)
       VALUES ($1, $2, $3, $4, $5, $6, $7, false)
       RETURNING rental_id`,
      [user_id, scooter_id, terminal_id, pickup_time, return_time, duration_days, total_cost]
    );

    const rentalId = rentalRes.rows[0].rental_id;

    // Insert bill
    const billRes = await pool.query(
      `INSERT INTO bills (user_id, rental_id, amount_due, bill_date)
       VALUES ($1, $2, $3, NOW())
       RETURNING bill_id`,
      [user_id, rentalId, total_cost]
    );

    const billId = billRes.rows[0].bill_id;

    res.status(200).json({ rental_id: rentalId, bill_id: billId });
  } catch (err) {
    console.error('❌ Rental insert error:', err);
    res.status(500).json({ error: 'Failed to insert rental' });
  }
});


// ✅ Start the server
app.listen(port, () => {
  console.log(`✅ Server running at http://localhost:${port}`);
});

