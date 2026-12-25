CREATE VIEW obligation_balances AS
SELECT o.*,g.gift_date,g.reference,g.person_name,g.village,
 coalesce(r.total,0) AS returned,coalesce(w.total,0) AS waived,
 CASE WHEN rev.id IS NOT NULL THEN 0 ELSE o.expected-coalesce(r.total,0)-coalesce(w.total,0) END AS remaining,
 CASE WHEN rev.id IS NOT NULL THEN 'CANCELLED'
 WHEN o.expected=coalesce(r.total,0)+coalesce(w.total,0) AND coalesce(w.total,0)>0 THEN 'WAIVED'
 WHEN o.expected=coalesce(r.total,0) THEN 'SETTLED'
 WHEN coalesce(r.total,0)>0 THEN 'PARTIAL' ELSE 'OPEN' END AS state
FROM obligations o JOIN gifts g ON g.id=o.original_id AND g.owner_id=o.owner_id
LEFT JOIN gift_reversals rev ON rev.gift_id=g.id
LEFT JOIN LATERAL (SELECT sum(x.amount) total FROM gifts x WHERE x.obligation_id=o.id AND x.owner_id=o.owner_id
 AND NOT EXISTS(SELECT 1 FROM gift_reversals z WHERE z.gift_id=x.id)) r ON true
LEFT JOIN LATERAL (SELECT sum(x.amount) total FROM waivers x WHERE x.obligation_id=o.id AND x.owner_id=o.owner_id
 AND NOT EXISTS(SELECT 1 FROM waiver_reversals z WHERE z.waiver_id=x.id)) w ON true;
