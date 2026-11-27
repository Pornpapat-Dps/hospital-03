import Swal from 'sweetalert2';

const brand = '#1B2A4A';

export function notify(message, icon = 'info') {
  return Swal.fire({
    icon,
    title: message,
    confirmButtonText: 'ตกลง',
    confirmButtonColor: brand,
    heightAuto: false,
  });
}

export async function confirmAction(title, text, confirmButtonText = 'ยืนยัน') {
  const result = await Swal.fire({
    icon: 'question',
    title,
    text,
    showCancelButton: true,
    confirmButtonText,
    cancelButtonText: 'ยกเลิก',
    confirmButtonColor: brand,
    cancelButtonColor: '#64748B',
    reverseButtons: true,
    focusCancel: true,
    heightAuto: false,
  });
  return result.isConfirmed;
}
