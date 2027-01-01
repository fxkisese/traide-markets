-- Migration 0006: add position-tool and screenshot audit fields to Trade.
-- Rollback: drop the columns added below after backing up the data.

alter table trade add column if not exists account_size numeric(18,2);
alter table trade add column if not exists account_currency char(3) not null default 'USD';
alter table trade add column if not exists risk_pct numeric(7,3);
alter table trade add column if not exists risk_amount numeric(18,2);
alter table trade add column if not exists lot_size numeric(14,4);
alter table trade add column if not exists leverage numeric(10,2);
alter table trade add column if not exists reward_risk numeric(10,3);
alter table trade add column if not exists tv_profit_ticks numeric(20,3);
alter table trade add column if not exists tv_stop_ticks numeric(20,3);
alter table trade add column if not exists screenshot_key text;
alter table trade add column if not exists raw_extraction jsonb;
alter table trade add column if not exists extraction_flags jsonb not null default '[]'::jsonb;
