import { jsPDF } from 'jspdf';

describe('Visual invitation PDF export', () => {
  it('exports portrait and landscape pages with their original proportions', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 100;
    canvas.height = 200;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#123456';
    context.fillRect(0, 0, 100, 200);
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'px', format: [100, 200],
      compress: true, hotfixes: ['px_scaling'] });
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, 100, 200, undefined, 'FAST');
    pdf.addPage([200, 100], 'landscape');
    expect(pdf.internal.pageSize.getWidth()).toBeCloseTo(200, 1);
    expect(pdf.internal.pageSize.getHeight()).toBeCloseTo(100, 1);
    expect(pdf.getNumberOfPages()).toBe(2);
    const bytes = new Uint8Array(pdf.output('arraybuffer'));
    expect(String.fromCharCode(...Array.from(bytes.slice(0, 5)))).toBe('%PDF-');
    expect(bytes.length).toBeGreaterThan(1000);
  });
});
