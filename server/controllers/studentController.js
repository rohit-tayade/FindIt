import { getStudentDashboardData } from '../models/studentModel.js';

export async function getStudentDashboard(req, res, next) {
  try {
    const dashboard = await getStudentDashboardData(req.currentUser.user_id);
    return res.json(dashboard);
  } catch (error) {
    return next(error);
  }
}
