(() =>{
    `use strict`;

    const COLORS = {
        info: `#1f2937`,
        success: `#16a34a`,
        error: `#dc2626`
    }

    let container = null;
    let hideTimer = null;

    function getContainer(){
        if(container && document.body.contains(container)) return container;

        container = document.createElement('div');
        container.setAttribute('role', 'status');
        container.setAttribute('aria-live', 'polite');

        const isMobile = window.innerWidth <= 480;
        Object.assign(container.style, {
            position: 'fixed',
            bottom: isMobile ? '16px' : '24px' ,
            right: isMobile ? '16px' : '24px',
            left: isMobile ? '16px' : 'auto',
            zIndex: '99999',
            padding: '12px 18px',
            borderRadius: '8px',
            color: '#ffffff',
            fontFamily: 'system-ui, -apple-system, sans-serif',
            fontSize: '14px',
            lineHeight: '1.4',
            boxShadow: '0 8px 20px rgba(0, 0, 0, 0.18)',
            opacity: '0',
            transform: 'translateY(8px)',
            transition: 'opacity 0.2s ease, transform 0.2s ease',
            wordBreak: 'break-word',
            textAlign: isMobile ? 'center' : 'left',
            pointerEvents: 'none',
            maxWidth: isMobile ? 'none' : '340px'
        });

        document.body.appendChild(container);
        return container;
    }

    function showToast(message, type ='info', duration = 3000){
        if(!message) return;

        const el = getContainer();
        el.textContent = message;
        el.style.backgroundColor = COLORS[type] || COLORS.info;

        requestAnimationFrame(() =>{
            el.style.opacity = '1';
            el.style.transform = 'translateY(0)';
        });

        clearTimeout(hideTimer);
        hideTimer = setTimeout(() =>{
            el.style.opacity = '0';
            el.style.transform = 'translateY(8px)';
        }, duration);
    }

    window.showToast = showToast;
})();