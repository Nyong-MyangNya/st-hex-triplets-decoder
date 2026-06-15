(async function() {
    /**
     * 16진수 트리플렛 코드를 실시간으로 순수 한글로 복원하는 핵심 코어
     */
    function decodeHexTriplets(text) {
        if (!text || typeof text !== 'string') return text;
        if (!text.includes('<0x') && !text.includes('<0X') && !text.includes('&lt;0x')) return text;

        let normalized = text
            .replace(/&lt;0x([0-9A-Fa-f]{2})&gt;/gi, '<0x$1>')
            .replace(/&lt;0x([0-9A-Fa-f]{2})>/gi, '<0x$1>')
            .replace(/<0x([0-9A-Fa-f]{2})&gt;/gi, '<0x$1>');

        const blockPattern = /(?:<0x[0-9A-Fa-f]{2}>)+/gi;
        const hexPattern = /<0x([0-9A-Fa-f]{2})>/gi;
        const decoder = new TextDecoder('utf-8', { fatal: false });

        return normalized.replace(blockPattern, (match) => {
            const hexValues = [];
            let hexMatch;
            
            hexPattern.lastIndex = 0;
            while ((hexMatch = hexPattern.exec(match)) !== null) {
                hexValues.push(hexMatch[1]);
            }

            const validLength = Math.floor(hexValues.length / 3) * 3;
            if (validLength === 0) return match;

            const processTriplets = hexValues.slice(0, validLength);
            const remainTriplets = hexValues.slice(validLength);

            try {
                const byteArray = new Uint8Array(processTriplets.map(h => parseInt(h, 16)));
                const decoded = decoder.decode(byteArray);
                
                // [시각화 추가] 실제로 변환이 일어났을 때만 콘솔에 하늘색으로 출력합니다.
                console.log(`%c[Hex Triplets Decoder] ⚡ 헥사 코드 복원 성공: ${match.slice(0, 30)}... ➔ ${decoded}`, 'color: #00ffff; font-weight: bold;');
                
                const remainder = remainTriplets.map(h => `<0x${h.toUpperCase()}>`).join('');
                return decoded + remainder;
            } catch (e) {
                return match;
            }
        });
    }

    /**
     * 화면(DOM) 변경 사항을 실시간으로 감시
     */
    function startDOMObserver() {
        const chatContainer = document.getElementById('chat') || document.body;

        const observer = new MutationObserver((mutations) => {
            observer.disconnect();

            const walker = document.createTreeWalker(chatContainer, NodeFilter.SHOW_TEXT, null, false);
            let node;
            while (node = walker.nextNode()) {
                const text = node.nodeValue;
                if (text && (text.includes('<0x') || text.includes('<0X') || text.includes('&lt;0x'))) {
                    const decoded = decodeHexTriplets(text);
                    if (decoded !== text) {
                        node.nodeValue = decoded;
                    }
                }
            }

            observer.observe(chatContainer, { childList: true, subtree: true, characterData: true });
        });

        observer.observe(chatContainer, { childList: true, subtree: true, characterData: true });
    }

    // 정적 데이터용 가로채기 훅 주입
    try {
        const extMod = await import('/scripts/extensions.js');
        if (extMod && typeof extMod.getContext === 'function') {
            const ctx = extMod.getContext();
            if (ctx && ctx.messageFormatting) {
                const target = ctx.messageFormatting;
                const propKeys = new Set([
                    ...Object.getOwnPropertyNames(target), 
                    ...Object.getOwnPropertyNames(Object.getPrototypeOf(target) || {})
                ]);
                
                let hookedCount = 0;

                for (const key of propKeys) {
                    if (['constructor', 'arguments', 'caller', 'callee'].includes(key)) continue;

                    try {
                        if (typeof target[key] === 'function') {
                            const originalFn = target[key];
                            target[key] = function(...args) {
                                const modifiedArgs = args.map(arg => {
                                    if (typeof arg === 'string') return decodeHexTriplets(arg);
                                    if (arg && typeof arg === 'object' && typeof arg.mes === 'string') arg.mes = decodeHexTriplets(arg.mes);
                                    return arg;
                                });
                                let result = originalFn.apply(this, modifiedArgs);
                                if (typeof result === 'string') result = decodeHexTriplets(result);
                                return result;
                            };
                            hookedCount++;
                        }
                    } catch (innerErr) {}
                }
                console.log(`%c[Hex Triplets Decoder] 정적 데이터용 messageFormatting 훅 주입 성공! (${hookedCount}개 프로세스)`, 'color: #00ff00; font-weight: bold;');
            }
        }
    } catch (e) {
        console.error('[Hex Triplets Decoder] 정적 훅 주입 중 치명적 예외 발생:', e);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', startDOMObserver);
    } else {
        startDOMObserver();
    }
})();