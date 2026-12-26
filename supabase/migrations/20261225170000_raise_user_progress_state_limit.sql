-- Nâng ngưỡng lưu trữ JSONB của public.user_progress từ 2 MB lên 5 MB để bảo đảm dư địa
-- cho người học tích lũy trọn bộ 10.057 thẻ FSRS HSK 1–9, từ đã lưu, nhiều bộ thẻ riêng và lịch sử nhiều năm.
alter table public.user_progress
  drop constraint if exists state_max_size;

alter table public.user_progress
  add constraint state_max_size check (octet_length(state::text) <= 5242880);
