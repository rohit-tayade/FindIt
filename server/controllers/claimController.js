import {
  cancelOwnClaim,
  createClaim,
  listUserClaims,
} from '../models/claimModel.js';
import { validateClaimInput } from '../utils/validation.js';

export async function submitClaim(req, res, next) {
  try {
    const { isValid, errors, data } = validateClaimInput(req.body);
    if (!isValid) {
      return res.status(400).json({ error: 'Validation failed.', errors });
    }

    const claim = await createClaim({
      claimantId: req.currentUser.user_id,
      itemId: data.item_id,
      claimDescription: data.claim_description,
      evidenceDescription: data.evidence_description,
    });

    return res.status(201).json({
      message: 'Ownership claim submitted for administrator verification.',
      claim,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getMyClaims(req, res, next) {
  try {
    const claims = await listUserClaims(req.currentUser.user_id);
    return res.json({ claims });
  } catch (error) {
    return next(error);
  }
}

export async function cancelMyClaim(req, res, next) {
  try {
    const claimId = Number(req.params.id);
    if (!Number.isInteger(claimId) || claimId <= 0) {
      return res.status(400).json({ error: 'Invalid claim ID.' });
    }

    const claim = await cancelOwnClaim({
      claimId,
      userId: req.currentUser.user_id,
    });

    return res.json({ message: 'Claim cancelled.', claim });
  } catch (error) {
    return next(error);
  }
}
