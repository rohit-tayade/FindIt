import { Router } from 'express';
import { listCategories } from '../models/categoryModel.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const categories = await listCategories();
    return res.json({ categories });
  } catch (error) {
    return next(error);
  }
});

export default router;
