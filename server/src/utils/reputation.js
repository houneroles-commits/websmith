import { query } from '../db/index.js';

/**
 * Recomputes a developer's reputation score, average rating, completion rate, and trust badges.
 * Formula: weighted combination of rating (60%), completion rate (25%), and response speed (15%).
 */
export async function recalculateDeveloperReputation(developerId) {
  const ratingsRes = await query(
    `SELECT COUNT(*)::int AS total, COALESCE(AVG(score), 0)::float AS avg_score
     FROM ratings
     WHERE ratee_id = $1 AND moderated_hidden = FALSE`,
    [developerId]
  );

  const contractsRes = await query(
    `SELECT
       COUNT(*) FILTER (WHERE status IN ('completed', 'cancelled', 'disputed'))::int AS finished,
       COUNT(*) FILTER (WHERE status = 'completed')::int AS completed
     FROM contracts
     WHERE developer_id = $1`,
    [developerId]
  );

  const devRes = await query(
    `SELECT avg_response_minutes, approval_status, stripe_onboarding_complete
     FROM developer_profiles WHERE user_id = $1`,
    [developerId]
  );

  if (devRes.rows.length === 0) return null;

  const totalReviews = ratingsRes.rows[0].total;
  const avgRating = Number(ratingsRes.rows[0].avg_score.toFixed(2));
  const finished = contractsRes.rows[0].finished;
  const completed = contractsRes.rows[0].completed;
  const completionRate = finished > 0 ? Number(((completed / finished) * 100).toFixed(2)) : 100;
  const responseMinutes = devRes.rows[0].avg_response_minutes || 60;

  const ratingNorm = totalReviews > 0 ? (avgRating / 5) * 100 : 80;
  const responseNorm = Math.max(0, Math.min(100, 100 - (responseMinutes - 15) * 0.5));
  const reputationScore = Number(
    (ratingNorm * 0.6 + completionRate * 0.25 + responseNorm * 0.15).toFixed(2)
  );

  const badges = [];
  if (devRes.rows[0].approval_status === 'approved') badges.push('Vetted Smith');
  if (totalReviews >= 2 && avgRating >= 4.7) badges.push('Top Rated');
  if (responseMinutes <= 45) badges.push('Fast Responder');
  if (completed >= 3 && completionRate >= 95) badges.push('Master Builder');
  if (devRes.rows[0].stripe_onboarding_complete) badges.push('Payout Verified');

  await query(
    `UPDATE developer_profiles
     SET avg_rating = $2,
         total_reviews = $3,
         completion_rate = $4,
         reputation_score = $5,
         trust_badges = $6::jsonb,
         updated_at = NOW()
     WHERE user_id = $1`,
    [developerId, avgRating, totalReviews, completionRate, reputationScore, JSON.stringify(badges)]
  );

  return { avgRating, totalReviews, completionRate, reputationScore, badges };
}
