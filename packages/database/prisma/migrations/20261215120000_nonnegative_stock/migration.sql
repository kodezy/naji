BEGIN;

LOCK TABLE "stock", "transaction" IN ACCESS EXCLUSIVE MODE;

DO $$
DECLARE
    first_excess_sale record;
    trade record;
    available bigint;
    stock_cost numeric;
    sale_cost numeric;
    scaled_cost numeric;
    whole_cost_units numeric;
    remainder numeric;
BEGIN
    FOR first_excess_sale IN
        SELECT DISTINCT ON ("stockId") "id", "stockId", "occurredOn", "sequence"
        FROM "transaction"
        WHERE "balanceQuantity" < 0
        ORDER BY "stockId", "occurredOn", "sequence"
    LOOP
        available := 0;
        stock_cost := 0;

        UPDATE "transaction" SET "balanceQuantity" = 0 WHERE "id" = first_excess_sale."id";

        FOR trade IN
            SELECT "id", "type", "quantity", "total"
            FROM "transaction"
            WHERE "stockId" = first_excess_sale."stockId"
                AND ("occurredOn", "sequence") > (first_excess_sale."occurredOn", first_excess_sale."sequence")
            ORDER BY "occurredOn", "sequence"
        LOOP
            IF trade."type" = 'BUY' THEN
                available := available + trade."quantity";
                stock_cost := stock_cost + trade."total";
                sale_cost := NULL;
            ELSIF trade."quantity" >= available THEN
                sale_cost := stock_cost;
                available := 0;
                stock_cost := 0;
            ELSE
                scaled_cost := stock_cost * trade."quantity" * 10000000000;
                whole_cost_units := div(scaled_cost, available);
                remainder := mod(scaled_cost, available);

                IF 2 * remainder > available OR (2 * remainder = available AND mod(whole_cost_units, 2) = 1) THEN
                    whole_cost_units := whole_cost_units + 1;
                END IF;

                sale_cost := whole_cost_units * 0.0000000001;
                available := available - trade."quantity";
                stock_cost := stock_cost - sale_cost;
            END IF;

            UPDATE "transaction"
            SET "balanceQuantity" = available,
                "balanceCost" = stock_cost,
                "costOfSale" = sale_cost,
                "profit" = trade."total" - sale_cost
            WHERE "id" = trade."id";
        END LOOP;

        UPDATE "stock"
        SET "quantity" = available, "cost" = stock_cost
        WHERE "id" = first_excess_sale."stockId";
    END LOOP;
END;
$$;

ALTER TABLE "stock" ADD CONSTRAINT "stock_quantity_nonnegative" CHECK ("quantity" >= 0);
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_balance_quantity_nonnegative" CHECK ("balanceQuantity" >= 0);

COMMIT;
