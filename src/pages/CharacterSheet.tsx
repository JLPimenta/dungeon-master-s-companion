import {copyText} from "@/utils/copyText";
import {useParams, useNavigate} from 'react-router-dom';
import {useCallback, useEffect, useRef, useState} from 'react';
import {useCharacter, useSaveCharacter} from '@/hooks/useCharacters';
import type {AnySheet as CharacterSheetType} from '@/systems/types';
import {findSystem} from '@/systems/registry';
import {UnsavedChangesBar} from '@/components/sheet/UnsavedChangesBar';
import {Button} from '@/components/ui/button';
import {Switch} from '@/components/ui/switch';
import {ArrowLeft, Check, Copy, Globe, Loader2, Lock, Maximize, Minimize, Share2} from 'lucide-react';
import {toast} from 'sonner';
import {useUserPreferences} from '@/hooks/useUserPreferences';
import {FullscreenLoader} from '@/components/brand/FullscreenLoader';
import {onAppBackground, siteOrigin} from '@/native/platform';
import {SheetChromeProvider, isFullscreenSupported, type SheetChrome} from '@/systems/shared/chrome/SheetChromeContext';

type SaveStatus = 'idle' | 'saving' | 'saved';

function SaveIndicator({status}: {status: SaveStatus}) {
    if (status === 'idle') return null;
    if (status === 'saving') {
        return (
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin"/>
                Salvando...
            </span>
        );
    }
    return (
        <span className="flex items-center gap-1.5 text-sm text-green-500">
            <Check className="h-3.5 w-3.5"/>
            Salvo!
        </span>
    );
}

export function FloatingSaveIndicator({ status }: { status: SaveStatus }) {
    if (status === 'idle') return null;
    return (
        <div className="fixed z-50 flex items-center gap-2 rounded-full border border-border/50 bg-background/95 px-4 py-2 text-sm shadow-lg backdrop-blur animate-in fade-in slide-in-from-bottom-5 bottom-6 left-1/2 -translate-x-1/2 md:bottom-8 md:right-8 md:left-auto md:translate-x-0">
            {status === 'saving' ? (
                <>
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span className="text-primary font-medium tracking-wide">Salvando...</span>
                </>
            ) : (
                <>
                    <Check className="h-4 w-4 text-green-500" />
                    <span className="text-green-500 font-medium tracking-wide">Salvo!</span>
                </>
            )}
        </div>
    );
}

function deepEqual(obj1: any, obj2: any): boolean {
    if (obj1 === obj2) return true;
    if (typeof obj1 !== 'object' || typeof obj2 !== 'object' || obj1 == null || obj2 == null) return false;
    
    if (Array.isArray(obj1) && Array.isArray(obj2)) {
        if (obj1.length !== obj2.length) return false;
        for (let i = 0; i < obj1.length; i++) {
            if (!deepEqual(obj1[i], obj2[i])) return false;
        }
        return true;
    }
    
    const keys1 = Object.keys(obj1);
    const keys2 = Object.keys(obj2);
    
    if (keys1.length !== keys2.length) return false;
    
    for (const key of keys1) {
        if (!keys2.includes(key) || !deepEqual(obj1[key], obj2[key])) return false;
    }
    
    return true;
}

export default function CharacterSheetPage() {
    const {id} = useParams<{ id: string }>();
    const navigate = useNavigate();
    const {data: sheet, isLoading} = useCharacter(id);
    const saveMutation = useSaveCharacter();
    const [local, setLocal] = useState<CharacterSheetType | null>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
    const debounceRef = useRef<ReturnType<typeof setTimeout>>();
    const isDirtyRef = useRef(false);
    const pendingRef = useRef(false);
    const needsResaveRef = useRef(false);
    const localRef = useRef<CharacterSheetType | null>(null);
    const lastSavedRef = useRef<CharacterSheetType | null>(null);
    const savedTimerRef = useRef<ReturnType<typeof setTimeout>>();
    const [scrolled, setScrolled] = useState(false);
    const { autoSaveEnabled } = useUserPreferences();
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 80);
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    useEffect(() => {
        if (sheet && !isDirtyRef.current && !pendingRef.current && !needsResaveRef.current) {
            setLocal(sheet);
            localRef.current = sheet;
            if (!lastSavedRef.current) {
                lastSavedRef.current = sheet;
            }
        }
    }, [sheet]);

    // Warn before unloading while a save is in-flight
    useEffect(() => {
        const handler = (e: BeforeUnloadEvent) => {
            if (pendingRef.current || isDirtyRef.current) {
                e.preventDefault();
            }
        };
        window.addEventListener('beforeunload', handler);
        return () => window.removeEventListener('beforeunload', handler);
    }, []);

    const flush = useCallback(() => {
        const data = localRef.current;
        if (!data) return;

        // Dirty-check: skip if nothing changed since last save
        if (lastSavedRef.current && deepEqual(data, lastSavedRef.current)) {
            isDirtyRef.current = false;
            return;
        }

        if (pendingRef.current) {
            needsResaveRef.current = true;
            return;
        }

        pendingRef.current = true;
        needsResaveRef.current = false;
        setSaveStatus('saving');

        saveMutation.mutate(data, {
            onSuccess: () => {
                lastSavedRef.current = data;
                setSaveStatus('saved');
                clearTimeout(savedTimerRef.current);
                savedTimerRef.current = setTimeout(() => setSaveStatus('idle'), 5000);
                
                if (!needsResaveRef.current) {
                    isDirtyRef.current = false;
                    setHasUnsavedChanges(false);
                }
            },
            onError: (err) => {
                setSaveStatus('idle');
                const isUserError = err.message.toLowerCase().includes('texto')
                    || err.message.toLowerCase().includes('limite');

                toast.error(err.message, {
                    duration: isUserError ? 8000 : 4000,
                    description: isUserError
                        ? 'Verifique os campos de Personalidade, Traços de Espécie e Talentos.'
                        : undefined,
                });

                if (!isUserError && lastSavedRef.current) {
                    setLocal(lastSavedRef.current);
                    if (!needsResaveRef.current) {
                        isDirtyRef.current = false;
                        setHasUnsavedChanges(false);
                    }
                }
            },
            onSettled: () => {
                pendingRef.current = false;
                if (needsResaveRef.current) flush();
            }
        });
    }, [saveMutation]);

    const update = useCallback((patch: Partial<CharacterSheetType>) => {
        isDirtyRef.current = true;
        setHasUnsavedChanges(true);
        setLocal(prev => {
            if (!prev) return prev;
            const next = {...prev, ...patch};
            localRef.current = next;
            if (autoSaveEnabled) {
                clearTimeout(debounceRef.current);
                debounceRef.current = setTimeout(() => flush(), 10000);
            }
            return next;
        });
    }, [flush, autoSaveEnabled]);

    const handleBlur = useCallback(() => {
        if (isDirtyRef.current && autoSaveEnabled) {
            clearTimeout(debounceRef.current);
            flush();
        }
    }, [flush, autoSaveEnabled]);

    // No APK, salva o que o salvamento automático ainda tinha na fila antes de o
    // Android poder encerrar o app em segundo plano.
    useEffect(() => onAppBackground(handleBlur), [handleBlur]);

    const handleDiscard = useCallback(() => {
        if (lastSavedRef.current) {
            setLocal(lastSavedRef.current);
            localRef.current = lastSavedRef.current;
            isDirtyRef.current = false;
            setHasUnsavedChanges(false);
            clearTimeout(debounceRef.current);
        }
    }, []);

    // Mantém o estado em sincronia quando o usuário sai da tela cheia com Esc.
    useEffect(() => {
        const onChange = () => setIsFullscreen(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', onChange);
        return () => document.removeEventListener('fullscreenchange', onChange);
    }, []);

    const toggleFullscreen = async () => {
        if (!document.fullscreenElement) {
            await document.documentElement.requestFullscreen();
            setIsFullscreen(true);
        } else {
            await document.exitFullscreen();
            setIsFullscreen(false);
        }
    };

    const [shareOpen, setShareOpen] = useState(false);

    const handleCopyShareLink = () => {
        if (!local) return;
        const url = `${siteOrigin()}/character/shared/${local.id}`;
        copyText(url)
            .then(() => toast.success('Link copiado para a área de transferência!'))
            .catch(() => toast.error('Não foi possível copiar. Selecione o link e copie.'));
    };

    const handleToggleShared = (checked: boolean) => {
        update({ isShared: checked });
        // Flush imediatamente para persistir a mudança de visibilidade
        setTimeout(() => {
            clearTimeout(debounceRef.current);
            flush();
        }, 0);
        toast.info(checked
            ? 'Ficha agora está pública via link de compartilhamento.'
            : 'Ficha agora está privada. Apenas você pode acessá-la.'
        );
    };

    if (isLoading) {
        return <FullscreenLoader/>;
    }

    if (!local) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center gap-4">
                <p className="text-muted-foreground">Ficha não encontrada.</p>
                <Button variant="outline" onClick={() => navigate('/')}>Voltar</Button>
            </div>
        );
    }

    // Único ponto de contato da página com o sistema da ficha.
    const system = findSystem(local);
    if (!system) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
                <p className="text-muted-foreground">
                    Esta ficha usa um sistema de jogo que esta versão do Grimório ainda não suporta.
                    Recarregue a página para buscar a versão mais recente.
                </p>
                <Button variant="outline" onClick={() => navigate('/')}>Voltar</Button>
            </div>
        );
    }
    const SystemSheet = system.SheetComponent;

    const chrome: SheetChrome = {
        readOnly: false,
        onBack: () => navigate('/'),
        save: {
            status: saveStatus,
            hasUnsavedChanges,
            autoSaveEnabled,
            showUnsavedBar: hasUnsavedChanges && !autoSaveEnabled,
            isSaving: saveStatus === 'saving',
            onSave: flush,
            onDiscard: handleDiscard,
        },
        share: {
            isShared: !!local.isShared,
            link: `${siteOrigin()}/character/shared/${local.id}`,
            onToggle: handleToggleShared,
            onCopyLink: handleCopyShareLink,
        },
        fullscreen: isFullscreenSupported()
            ? {active: isFullscreen, onToggle: () => { void toggleFullscreen(); }}
            : undefined,
    };

    // Layout do redesign v2: desenha a própria barra superior e a barra de salvar.
    if (system.ownsChrome) {
        return (
            <SheetChromeProvider value={chrome}>
                <SystemSheet sheet={local} onChange={update} onBlur={handleBlur}/>
            </SheetChromeProvider>
        );
    }

    return (
        <SheetChromeProvider value={chrome}>
            <UnsavedChangesBar 
                isVisible={hasUnsavedChanges && !autoSaveEnabled} 
                onSave={flush} 
                onDiscard={handleDiscard} 
                isSaving={saveStatus === 'saving'} 
            />
            <div className="min-h-screen px-4 py-6 md:px-8">
                {/* Toolbar */}
            <div className="mx-auto mb-6 flex max-w-6xl items-center justify-between">
                <div className="flex items-center gap-3">
                    <Button variant="ghost" onClick={() => navigate('/')} className="gap-2">
                        <ArrowLeft className="h-4 w-4"/> Voltar
                    </Button>
                    <SaveIndicator status={saveStatus}/>
                </div>
                <div className="flex gap-2">
                    {/* Share dropdown */}
                    <div className="relative">
                        <Button
                            variant="outline"
                            size="icon"
                            onClick={() => setShareOpen(prev => !prev)}
                            title="Compartilhar"
                            className={local?.isShared ? 'border-primary/50 text-primary' : ''}
                        >
                            <Share2 className="h-4 w-4"/>
                        </Button>

                        {shareOpen && (
                            <>
                                {/* Backdrop invisível para fechar ao clicar fora */}
                                <div className="fixed inset-0 z-40" onClick={() => setShareOpen(false)} />

                                <div className="absolute right-0 top-full z-50 mt-2 w-80 rounded-lg border border-border bg-popover p-4 shadow-xl animate-in fade-in slide-in-from-top-2">
                                    {/* Header com status */}
                                    <div className="mb-3 flex items-center gap-2">
                                        {local?.isShared
                                            ? <Globe className="h-4 w-4 text-primary"/>
                                            : <Lock className="h-4 w-4 text-muted-foreground"/>
                                        }
                                        <span className="text-sm font-medium">
                                            {local?.isShared ? 'Ficha pública' : 'Ficha privada'}
                                        </span>
                                    </div>

                                    {/* Toggle */}
                                    <div className="flex items-center justify-between rounded-md border border-border/50 bg-muted/30 px-3 py-2.5">
                                        <label htmlFor="share-toggle" className="text-sm text-muted-foreground cursor-pointer">
                                            Permitir acesso via link
                                        </label>
                                        <Switch
                                            id="share-toggle"
                                            checked={local?.isShared ?? false}
                                            onCheckedChange={handleToggleShared}
                                        />
                                    </div>

                                    {/* Link section — só aparece quando compartilhada */}
                                    {local?.isShared && (
                                        <div className="mt-3 space-y-2">
                                            <p className="text-xs text-muted-foreground">
                                                Qualquer pessoa com o link poderá visualizar esta ficha em modo somente leitura.
                                            </p>
                                            <div className="flex gap-2">
                                                <input
                                                    readOnly
                                                    value={`${siteOrigin()}/character/shared/${local.id}`}
                                                    className="flex-1 truncate rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-muted-foreground"
                                                />
                                                <Button variant="outline" size="sm" onClick={handleCopyShareLink} className="gap-1.5 shrink-0">
                                                    <Copy className="h-3.5 w-3.5"/>
                                                    Copiar
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </>
                        )}
                    </div>

                    {isFullscreenSupported() && (
                        <Button variant="outline" size="icon" onClick={toggleFullscreen} title="Tela cheia">
                            {isFullscreen ? <Minimize className="h-4 w-4"/> : <Maximize className="h-4 w-4"/>}
                        </Button>
                    )}
                </div>
            </div>

            {/* Sheet content — layout definido pelo sistema da ficha */}
            <SystemSheet sheet={local} onChange={update} onBlur={handleBlur}/>

            {scrolled && <FloatingSaveIndicator status={saveStatus} />}
        </div>
        </SheetChromeProvider>
    );
}
