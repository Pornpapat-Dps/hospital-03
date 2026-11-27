"use client";

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Swal from 'sweetalert2';

export default function SweetAlertDialog({ isOpen, onClose, children, width = '48rem' }) {
  const [mount, setMount] = useState(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const target = document.createElement('div');
    let disposed = false;
    Swal.fire({
      html: target,
      width,
      padding: 0,
      background: 'transparent',
      showConfirmButton: false,
      showCloseButton: false,
      heightAuto: false,
      customClass: { popup: 'sweetalert-form-popup', htmlContainer: 'sweetalert-form-content' },
      didOpen: () => { if (!disposed) setMount(target); },
      didClose: () => { if (!disposed) onCloseRef.current?.(); },
    });
    return () => { disposed = true; setMount(null); Swal.close(); };
  }, [isOpen, width]);

  return mount ? createPortal(children, mount) : null;
}
