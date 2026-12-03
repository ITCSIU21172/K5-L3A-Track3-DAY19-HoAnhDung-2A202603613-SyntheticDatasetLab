# Lab 19 · Mê cung 5×5

- **Họ và tên** — Hồ Anh Dũng
- **MSSV** — 2A202603613

Mô hình nhận một mê cung văn bản rồi tự sinh chuỗi lệnh `U`, `D`, `L`, `R` hoặc chọn một trong ba đường cho trước. Verifier phát lại từng bước, kiểm tra biên và tường, rồi chấm `PASS` nếu chuỗi tối đa 20 bước kết thúc tại đích. Mỗi seed tạo lại cùng một bản đồ. Thuật toán tìm kiếm theo chiều rộng kiểm tra bản đồ có lời giải và tạo đường hợp lệ cho bài chọn đường.

## Chạy thử giao diện

Chạy từ thư mục gốc với Node.js 22.

```powershell
node --test maze/env.test.mjs
node maze/run.mjs --demo
Invoke-Item maze/demo.html
```

Demo có hai ca kiểm thử. Ở `maze-1`, `DRRRUR` tới đích. Chuỗi `RRRR` sẽ tới đúng tọa độ đích nếu bỏ qua tường, nhưng verifier trả `FAIL/wall` ở bước 2. Giao diện tô ô tường bị chặn. Hai ca này là dữ liệu kiểm thử, được ghi nhãn riêng.

## Tạo bộ dữ liệu thật

**Dùng chat AI có sẵn** phù hợp khi cần lấy vài mẫu ngay và chưa có API key hoặc model local. In đề bằng `node maze/run.mjs --prepare --tasks 3`. Dán từng đề vào chat mới, thử hai lần mỗi đề và chép nguyên văn mỗi phản hồi vào một dòng JSONL với các trường `taskId`, `attempt` và `output`. Dùng ID như `maze-1`, số lượt bắt đầu từ 1 và JSON escape cho dấu xuống dòng. Chấm tệp đã lưu bằng lệnh sau, thay tên model theo tên hiển thị trong chat.

```powershell
node maze/run.mjs --responses responses.jsonl --model 'ten-model' --tasks 3 --attempts 2
```

**Chạy Ollama** phù hợp nếu đã tải model và muốn lặp nhiều lượt mà không cần key. Mở Ollama, tải model một lần, sau đó chạy một đợt nhỏ trước. Bỏ các tùy chọn `--tasks` và `--attempts` để chạy 10 bản đồ × 3 lượt. Với `--choices`, Ollama giới hạn đầu ra thành JSON có một lựa chọn A, B hoặc C. Verifier vẫn tự kiểm tra đường mà model đã chọn. Bỏ `--choices` để model tự sinh toàn bộ chuỗi bước.

```powershell
ollama pull qwen2.5:0.5b
node maze/run.mjs --choices --tasks 3 --attempts 2
```

**Dùng API** giúp chạy tự động ngay nếu bạn đã có key và model hỗ trợ Chat Completions kèm tham số `temperature`. Đặt URL gốc và nhập key trong PowerShell 7.

```powershell
$env:MAZE_API_BASE_URL = 'https://dia-chi-nha-cung-cap/v1'
$env:MAZE_API_KEY = Read-Host 'API key' -MaskInput
node maze/run.mjs --provider api --model 'ten-model' --tasks 3 --attempts 2
Remove-Item Env:MAZE_API_KEY
```

## Kết quả và giới hạn

Mỗi đợt tạo một thư mục trong `maze/runs/`. Nộp `dataset.jsonl` chứa toàn bộ mẫu `PASS`, `runs.jsonl` giữ cả mẫu bị loại kèm lý do và `summary.json` để đối chiếu số liệu. Mở `index.html` trong thư mục đó để xem lại mà không cần chạy model. Tỉ lệ đạt tính trên các lượt có đầu ra đã chấm. Lỗi gọi model có bộ đếm riêng.

Đã chạy Qwen2.5 0.5B qua Ollama với 10 bản đồ, 3 lượt mỗi bản đồ và nhiệt độ 0,65.

| Đợt chạy | PASS | FAIL | Lỗi gọi model | Bản đồ có cả PASS và FAIL |
| --- | ---: | ---: | ---: | ---: |
| [Tự tìm đường](runs/2026-12-03T04-39-00.892Z/summary.json) | 0 | 30 | 0 | 0 |
| [Chọn đường](runs/2026-12-03T04-40-20.094Z/summary.json) | 4 | 26 | 0 | 3 |

Đợt tự tìm đường có 18 lượt sai định dạng, 11 lượt quá dài và 1 lượt ra khỏi biên. Bộ dữ liệu nộp của đợt chọn đường giữ cả [4 lượt PASS](runs/2026-12-03T04-40-20.094Z/dataset.jsonl), trong đó hai lượt chọn cùng đường trên `maze-2`. Mở [báo cáo tương tác](runs/2026-12-03T04-40-20.094Z/index.html) để xem các ví dụ PASS và FAIL.

Phạm vi là mê cung 5×5 có lời giải. Ở bài chọn đường, các ứng viên đã có sẵn nên số liệu chỉ đo khả năng chọn giữa ba đường trên các bản đồ này. Mẫu nhập tay có ít thông tin lấy mẫu hơn đợt tự động. Có sử dụng Codex để viết code và kiểm tra bài.
