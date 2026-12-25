ALTER TABLE gifts ADD COLUMN paper_reference varchar(120);
CREATE OR REPLACE VIEW gift_records AS
SELECT g.id,g.owner_id,g.reference,g.person_id,g.ceremony_id,g.obligation_id,g.direction,g.purpose,
 g.amount,g.currency,g.gift_date,g.expect_return,g.person_name,g.village,g.ceremony_title,
 g.payment_method,g.note,g.version,g.created_at, (r.id IS NOT NULL) AS reversed,
 CASE WHEN r.id IS NOT NULL THEN 'CANCELLED' ELSE coalesce(o.state,'GIFT_ONLY') END AS linked_state,
 o.id AS linked_obligation_id, g.paper_reference
FROM gifts g
LEFT JOIN gift_reversals r ON r.gift_id=g.id
LEFT JOIN obligation_balances o ON o.owner_id=g.owner_id AND (o.original_id=g.id OR o.id=g.obligation_id);
