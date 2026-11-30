import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { getJwtSecret } from '../config/security.js';
import { createId, inMemoryStore } from '../services/fallbackStore.js';

const useMemoryStore = () => !process.env.MONGO_URI || mongoose.connection.readyState !== 1;

const signToken = (user) => jwt.sign({ id: user.id || user._id, email: user.email }, getJwtSecret(), { expiresIn: '7d' });

export const registerUser = async (req, res) => {
  const { name, email, password, education = '', interests = [] } = req.body || {};

  if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string' || !name.trim() || !email.trim() || !password) {
    return res.status(400).json({ message: 'Name, email and password are required.' });
  }

  if (name.trim().length > 80 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || password.length < 8 || password.length > 128) {
    return res.status(400).json({ message: 'Enter a valid name and email, and a password between 8 and 128 characters.' });
  }
  if (typeof education !== 'string' || education.length > 160) {
    return res.status(400).json({ message: 'Education must be 160 characters or fewer.' });
  }
  if (!Array.isArray(interests) || interests.length > 20 || interests.some((interest) => typeof interest !== 'string' || interest.length > 60)) {
    return res.status(400).json({ message: 'Provide up to 20 interests, each 60 characters or fewer.' });
  }

  const normalizedEmail = email.toLowerCase().trim();

  if (useMemoryStore()) {
    const existingUser = inMemoryStore.users.find((user) => user.email.toLowerCase() === normalizedEmail);

    if (existingUser) {
      return res.status(400).json({ message: 'User already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = {
      id: createId('user'),
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      education,
      interests,
      createdAt: new Date(),
    };

    inMemoryStore.users.push(user);
    const token = signToken(user);

    return res.status(201).json({
      message: 'User registered successfully.',
      token,
      user: { ...user, password: undefined },
    });
  }

  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser) {
    return res.status(400).json({ message: 'User already exists.' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password: hashedPassword,
    education,
    interests,
  });

  const token = signToken(user);

  return res.status(201).json({
    message: 'User registered successfully.',
    token,
    user: { ...user.toObject(), password: undefined },
  });
};

export const loginUser = async (req, res) => {
  const { email, password } = req.body || {};

  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  const normalizedEmail = email.toLowerCase().trim();

  if (useMemoryStore()) {
    const user = inMemoryStore.users.find((storedUser) => storedUser.email.toLowerCase() === normalizedEmail);

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);

    if (!isValidPassword) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken(user);

    return res.json({
      message: 'Login successful.',
      token,
      user: { ...user, password: undefined },
    });
  }

  const user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }

  const isValidPassword = await bcrypt.compare(password, user.password);

  if (!isValidPassword) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }

  const token = signToken(user);

  return res.json({
    message: 'Login successful.',
    token,
    user: { ...user.toObject(), password: undefined },
  });
};
