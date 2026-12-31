import {
  createStudentProfile,
  findUserByFirebaseUid,
  updateOwnProfile,
} from '../models/userModel.js';
import {
  validateProfileUpdateInput,
  validateRegistrationInput,
} from '../utils/validation.js';

export async function registerStudent(req, res, next) {
  try {
    const existing = await findUserByFirebaseUid(req.firebaseUser.uid);
    if (existing) {
      return res.status(200).json({ user: existing });
    }

    const payload = {
      ...req.body,
      college_email: req.firebaseUser.email || req.body.college_email,
    };

    const { isValid, errors, data } = validateRegistrationInput(payload);
    if (!isValid) {
      return res.status(400).json({ error: 'Validation failed.', errors });
    }

    const user = await createStudentProfile({
      firebaseUid: req.firebaseUser.uid,
      profile: data,
    });

    return res.status(201).json({
      message: 'Registration submitted. Your account is pending administrator verification.',
      user,
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        error: 'A student account with this College ID, Enrollment Number, or Email already exists.',
      });
    }
    return next(error);
  }
}

export async function getCurrentProfile(req, res) {
  return res.json({ user: req.currentUser });
}

export async function updateCurrentProfile(req, res, next) {
  try {
    const { isValid, errors, data } = validateProfileUpdateInput(req.body);
    if (!isValid) {
      return res.status(400).json({ error: 'Validation failed.', errors });
    }

    const updated = await updateOwnProfile(req.currentUser.user_id, data);
    return res.json({ message: 'Profile updated successfully.', user: updated });
  } catch (error) {
    return next(error);
  }
}
