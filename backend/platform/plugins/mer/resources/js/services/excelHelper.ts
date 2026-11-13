/**
 * Tiện ích Xuất & Nhập dữ liệu Excel / CSV chuẩn UTF-8 tiếng Việt
 * Không phụ thuộc thư viện nặng ngoài, mở trực tiếp bằng Microsoft Excel & Google Sheets
 */

export function exportToExcel(filename: string, headers: string[], rows: (string | number | boolean | null | undefined)[][]): void {
    const cleanRows = rows.map(row =>
        row.map(val => {
            if (val === null || val === undefined) {
                return '""';
            }
            const str = String(val).replace(/"/g, '""');
            return `"${str}"`;
        }).join(',')
    );

    const cleanHeaders = headers.map(h => `"${String(h).replace(/"/g, '""')}"`).join(',');
    const csvContent = '\uFEFF' + [cleanHeaders, ...cleanRows].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);

    const dateStr = new Date().toISOString().slice(0, 10);
    const finalName = filename.endsWith('.csv') || filename.endsWith('.xlsx')
        ? filename
        : `${filename}_${dateStr}.csv`;

    link.setAttribute('href', url);
    link.setAttribute('download', finalName);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

export function importFromCsv(file: File): Promise<{ headers: string[]; rows: string[][] }> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const text = (e.target?.result as string) || '';
                const lines = text.split(/\r\n|\n/).filter(line => line.trim().length > 0);
                if (!lines.length) {
                    resolve({ headers: [], rows: [] });
                    return;
                }

                // Tách hàng theo dấu phẩy hoặc tab hoặc chấm phẩy
                const parseLine = (line: string): string[] => {
                    const delimiter = line.includes('\t') ? '\t' : (line.includes(';') && !line.includes(',') ? ';' : ',');
                    const result: string[] = [];
                    let current = '';
                    let inQuotes = false;

                    for (let i = 0; i < line.length; i++) {
                        const char = line[i];
                        if (char === '"') {
                            if (inQuotes && line[i + 1] === '"') {
                                current += '"';
                                i++;
                            } else {
                                inQuotes = !inQuotes;
                            }
                        } else if (char === delimiter && !inQuotes) {
                            result.push(current.trim());
                            current = '';
                        } else {
                            current += char;
                        }
                    }
                    result.push(current.trim());
                    return result;
                };

                const headers = parseLine(lines[0]);
                const rows = lines.slice(1).map(parseLine);
                resolve({ headers, rows });
            } catch (err) {
                reject(err);
            }
        };
        reader.onerror = (err) => reject(err);
        reader.readAsText(file, 'utf-8');
    });
}
