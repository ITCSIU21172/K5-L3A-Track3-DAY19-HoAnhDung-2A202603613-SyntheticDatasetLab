# Team

LAB 19 · Dataset từ environment của bạn. Nhóm 1–3 người · 105 phút trong buổi · nộp 12:45–13:00.

Hai phần: **environment** (task + verifier) và **dataset** (sinh → chấm → lọc). Nộp ba thứ: code, dataset, README một trang. Cách chấm: [RUBRIC.md](RUBRIC.md).

## Thông tin nhóm

- Tên: Hồ Anh Dũng
- Lớp: `L3A` 
- Nơi nộp (repo, notebook hoặc thư mục; hình thức tự do, miễn người khác mở ra và hiểu được): repo github trên lms
- Task nhóm chọn: Mê cung 5×5. Model đọc bản đồ dạng văn bản và tự tìm đường hoặc chọn một trong ba đường cho trước. Verifier mô phỏng từng bước để chấm.

## Thành viên

Họ tên đầy đủ và MSSV của mọi thành viên. Nhóm một người chỉ điền dòng 1; nhóm hai người để trống dòng 3.

Vai do nhóm tự chia theo hai phần của lab:

- **Environment:** task, `reset` / action / `step`, chỗ model làm việc.
- **Verifier:** code trả PASS hoặc FAIL kèm lý do, và một ca đã thử lừa verifier (kết quả, và cách vá nếu lách được).
- **Dataset và README:** số lượt sinh, số giữ, vài mẫu bị loại kèm lý do, giới hạn còn thiếu.

| STT | Họ và tên | MSSV | Vai |
| --: | --------- | ---- | --- |
|   1 | Hồ Anh Dũng | 2A202603613 | Environment, verifier, dataset và README |

## Cá nhân

Mỗi thành viên tự viết một mục bên dưới (chép mẫu, đổi tiêu đề thành họ tên không dấu và MSSV, ví dụ `## NguyenVanAn-20241234`).

## HoVaTen-MSSV
Hồ Anh Dũng - 2A202603613
### Phần việc phụ trách

- **Phần 1** — Tạo mê cung 5×5 theo seed, mô phỏng các bước di chuyển và viết verifier. [Environment và verifier](maze/env.mjs) · [Kiểm thử](maze/env.test.mjs)
- **Phần 2** — Chạy Qwen2.5 0.5B qua Ollama, chấm và lọc dữ liệu, viết README và làm giao diện xem lại từng lượt. [Script sinh dữ liệu](maze/run.mjs) · [README bài làm](maze/README.md)

### Đóng góp cụ thể

- Mỗi seed tạo lại cùng một mê cung có lời giải. Verifier kiểm tra định dạng đầu ra, giới hạn 20 bước, biên bản đồ, tường và vị trí kết thúc. Một lượt được chấm `PASS` khi đường đi hợp lệ và kết thúc tại đích.
- Để thử lừa verifier, dùng chuỗi `RRRR` trên bản đồ `maze-1`. Nếu bỏ qua tường, chuỗi này sẽ tới đúng tọa độ đích. Verifier trả `FAIL` với lý do `wall` ở bước 2. Ca thử này đã bị chặn nên không cần vá.
- Chạy 10 bản đồ, mỗi bản đồ 3 lượt cho mỗi biến thể. Đợt tự tìm đường có **0 PASS, 30 FAIL**. Đợt chọn đường có **4 PASS, 26 FAIL**, giữ cả 4 mẫu PASS. Có 3 bản đồ xuất hiện cả PASS lẫn FAIL.
- Trong đợt chọn đường, lượt 1 của `maze-1` bị loại vì đâm tường và lượt 2 bị loại vì ra ngoài bản đồ. Giao diện cho xem đường đi và lý do chấm của từng lượt.
- Dataset phản ánh khả năng chọn giữa ba đường có sẵn trên các mê cung 5×5 đã thử.
- Có sử dụng Codex để hỗ trợ viết code và kiểm tra bài.

### Bằng chứng

- [Dataset giữ lại](maze/runs/2026-12-03T04-40-20.094Z/dataset.jsonl) · [Log đủ 30 lượt và lý do loại](maze/runs/2026-12-03T04-40-20.094Z/runs.jsonl) · [Số liệu đợt chọn đường](maze/runs/2026-12-03T04-40-20.094Z/summary.json) · [Báo cáo tương tác](maze/runs/2026-12-03T04-40-20.094Z/index.html)
- [Số liệu đợt tự tìm đường](maze/runs/2026-12-03T04-39-00.892Z/summary.json)
- Chạy từ thư mục gốc bằng PowerShell để kiểm tra verifier và đếm lại số liệu đã lưu.

```powershell
node --test maze/env.test.mjs
$run = 'maze/runs/2026-12-03T04-40-20.094Z'
$rows = Get-Content "$run/runs.jsonl" | ConvertFrom-Json
"Tổng lượt: $($rows.Count)"
$rows | Group-Object -Property { $_.verdict.status } | Select-Object Name, Count
"Số giữ: $((Get-Content "$run/dataset.jsonl" | Measure-Object -Line).Lines)"
```
