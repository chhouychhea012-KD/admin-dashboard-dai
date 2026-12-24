CREATE VIEW gift_records AS
SELECT g.*, (r.id IS NOT NULL) AS reversed,
 CASE WHEN r.id IS NOT NULL THEN 'CANCELLED' ELSE coalesce(o.state,'GIFT_ONLY') END AS linked_state,
 o.id AS linked_obligation_id
FROM gifts g
LEFT JOIN gift_reversals r ON r.gift_id=g.id
LEFT JOIN obligation_balances o ON o.owner_id=g.owner_id AND (o.original_id=g.id OR o.id=g.obligation_id);
