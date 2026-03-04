import { useEffect, useRef, useState } from 'react';

import { PlayerStatus } from '/@/shared/types/types';

interface MiniPlayerState {
    currentSong: {
        albumImageUrl: string | null;
        artist: string;
        duration: number;
        id: string;
        serverId: string;
        title: string;
        userFavorite: boolean;
        userRating: null | number;
    } | null;
    currentTime: number;
    muted: boolean;
    status: PlayerStatus;
    volume: number;
}

const DEFAULT_STATE: MiniPlayerState = {
    currentSong: null,
    currentTime: 0,
    muted: false,
    status: PlayerStatus.PAUSED,
    volume: 50,
};

const ipc = window.api?.ipc;

export const MiniPlayerApp = () => {
    const [state, setState] = useState<MiniPlayerState>(DEFAULT_STATE);
    const dragOffset = useRef<{ x: number; y: number } | null>(null);

    useEffect(() => {
        ipc?.on('mini-player:state', (data: MiniPlayerState) => {
            setState((prev) => ({ ...prev, ...data }));
        });

        return () => {
            ipc?.removeAllListeners('mini-player:state');
        };
    }, []);

    const sendControl = (action: string) => {
        ipc?.send('mini-player:control', action);
    };

    const handleRestore = () => {
        ipc?.send('mini-player:restore');
    };

    const handleMaximize = () => {
        ipc?.send('mini-player:maximize');
    };

    const handleMouseDown = (e: React.MouseEvent) => {
        if ((e.target as HTMLElement).closest('[data-nodrag]')) return;
        dragOffset.current = { x: e.screenX, y: e.screenY };
        ipc?.send('mini-player:drag-start', { x: e.screenX, y: e.screenY });

        const onMove = (moveEvent: MouseEvent) => {
            if (!dragOffset.current) return;
            ipc?.send('mini-player:drag-move', { x: moveEvent.screenX, y: moveEvent.screenY });
        };

        const onUp = () => {
            ipc?.send('mini-player:drag-end');
            dragOffset.current = null;
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };

        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
    };

    const { currentSong, currentTime, muted, status, volume } = state;
    const isPlaying = status === PlayerStatus.PLAYING;
    const duration = currentSong?.duration ?? 0;
    const progress = duration > 0 ? Math.min((currentTime / duration) * 100, 100) : 0;

    const formatTime = (secs: number) => {
        const m = Math.floor(secs / 60);
        const s = Math.floor(secs % 60);
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    const renderStars = (rating: null | number) => {
        const r = rating ?? 0;
        return (
            <div
                data-nodrag=""
                style={{
                    WebkitAppRegion: 'no-drag',
                    display: 'flex',
                    gap: 1,
                }}
            >
                {[1, 2, 3, 4, 5].map((star) => (
                    <span
                        key={star}
                        style={{
                            color: star <= r ? '#f5c518' : '#444',
                            cursor: 'pointer',
                            fontSize: 10,
                            lineHeight: 1,
                        }}
                        onClick={() => sendControl(`rate:${star === r ? 0 : star}`)}
                    >
                        ★
                    </span>
                ))}
            </div>
        );
    };

    return (
        <div
            onMouseDown={handleMouseDown}
            style={{
                WebkitAppRegion: 'drag',
                alignItems: 'center',
                background: 'rgba(24, 24, 28, 0.97)',
                borderRadius: 10,
                boxShadow: '0 4px 24px rgba(0,0,0,0.6)',
                cursor: 'default',
                display: 'flex',
                flexDirection: 'column',
                fontFamily: 'system-ui, sans-serif',
                height: 96,
                justifyContent: 'space-between',
                overflow: 'hidden',
                padding: '7px 10px 6px',
                userSelect: 'none',
                width: 400,
            }}
        >
            {/* Top row: album art + track info + controls */}
            <div
                style={{
                    alignItems: 'center',
                    display: 'flex',
                    flex: 1,
                    gap: 10,
                    width: '100%',
                }}
            >
                {/* Album art */}
                <div
                    data-nodrag=""
                    style={{
                        WebkitAppRegion: 'no-drag',
                        borderRadius: 5,
                        flexShrink: 0,
                        height: 54,
                        overflow: 'hidden',
                        width: 54,
                    }}
                >
                    {currentSong?.albumImageUrl ? (
                        <img
                            alt=""
                            src={currentSong.albumImageUrl}
                            style={{ height: '100%', objectFit: 'cover', width: '100%' }}
                        />
                    ) : (
                        <div
                            style={{
                                alignItems: 'center',
                                background: '#2a2a2e',
                                color: '#555',
                                display: 'flex',
                                fontSize: 22,
                                height: '100%',
                                justifyContent: 'center',
                                width: '100%',
                            }}
                        >
                            ♪
                        </div>
                    )}
                </div>

                {/* Track info: title, artist, stars + heart */}
                <div
                    style={{
                        display: 'flex',
                        flex: 1,
                        flexDirection: 'column',
                        gap: 2,
                        minWidth: 0,
                        overflow: 'hidden',
                    }}
                >
                    <div
                        style={{
                            color: '#fff',
                            fontSize: 13,
                            fontWeight: 600,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {currentSong?.title ?? 'Nothing playing'}
                    </div>
                    <div
                        style={{
                            color: '#aaa',
                            fontSize: 11,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {currentSong?.artist ?? ''}
                    </div>
                    {/* Star rating */}
                    {currentSong && renderStars(currentSong.userRating)}
                </div>

                {/* Controls: heart, prev, play/pause, next, mute, restore, maximize */}
                <div
                    data-nodrag=""
                    style={{
                        WebkitAppRegion: 'no-drag',
                        alignItems: 'center',
                        display: 'flex',
                        flexShrink: 0,
                        gap: 1,
                    }}
                >
                    <ControlButton
                        label={currentSong?.userFavorite ? 'Unfavourite' : 'Favourite'}
                        style={{
                            color: currentSong?.userFavorite ? '#e05a5a' : '#666',
                            fontSize: 16,
                        }}
                        onClick={() => sendControl('favorite')}
                    >
                        {currentSong?.userFavorite ? '♥' : '♡'}
                    </ControlButton>
                    <ControlButton
                        label="Previous"
                        onClick={() => sendControl('previous')}
                    >
                        ⏮
                    </ControlButton>
                    <ControlButton
                        label={isPlaying ? 'Pause' : 'Play'}
                        primary
                        onClick={() => sendControl('play-pause')}
                    >
                        {isPlaying ? '⏸' : '▶'}
                    </ControlButton>
                    <ControlButton
                        label="Next"
                        onClick={() => sendControl('next')}
                    >
                        ⏭
                    </ControlButton>
                    <ControlButton
                        label={muted ? 'Unmute' : 'Mute'}
                        style={{ color: muted ? '#ff6b6b' : undefined }}
                        onClick={() => sendControl('mute')}
                    >
                        {muted ? '🔇' : volume > 50 ? '🔊' : volume > 0 ? '🔉' : '🔈'}
                    </ControlButton>
                    <ControlButton
                        label="Open Feishin"
                        style={{ color: '#888', fontSize: 11 }}
                        onClick={handleRestore}
                    >
                        ↗
                    </ControlButton>
                    <ControlButton
                        label="Maximise"
                        style={{ color: '#888', fontSize: 11 }}
                        onClick={handleMaximize}
                    >
                        ⬜
                    </ControlButton>
                </div>
            </div>

            {/* Progress bar */}
            <div
                style={{
                    alignItems: 'center',
                    display: 'flex',
                    gap: 6,
                    width: '100%',
                }}
            >
                <span style={{ color: '#666', flexShrink: 0, fontSize: 10 }}>
                    {formatTime(currentTime)}
                </span>
                <div
                    style={{
                        background: '#2e2e33',
                        borderRadius: 2,
                        flex: 1,
                        height: 3,
                        overflow: 'hidden',
                    }}
                >
                    <div
                        style={{
                            background: '#1db954',
                            borderRadius: 2,
                            height: '100%',
                            transition: 'width 0.5s linear',
                            width: `${progress}%`,
                        }}
                    />
                </div>
                <span style={{ color: '#666', flexShrink: 0, fontSize: 10 }}>
                    {formatTime(duration)}
                </span>
            </div>
        </div>
    );
};

interface ControlButtonProps {
    children: React.ReactNode;
    label: string;
    onClick: () => void;
    primary?: boolean;
    style?: React.CSSProperties;
}

const ControlButton = ({ children, label, onClick, primary, style }: ControlButtonProps) => (
    <button
        aria-label={label}
        style={{
            alignItems: 'center',
            background: primary ? 'rgba(255,255,255,0.1)' : 'transparent',
            border: 'none',
            borderRadius: 4,
            color: '#fff',
            cursor: 'pointer',
            display: 'flex',
            fontSize: primary ? 16 : 14,
            height: primary ? 30 : 26,
            justifyContent: 'center',
            padding: '0 5px',
            transition: 'background 0.15s',
            width: primary ? 32 : 26,
            ...style,
        }}
        title={label}
        type="button"
        onClick={onClick}
        onMouseEnter={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.15)';
        }}
        onMouseLeave={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background = primary
                ? 'rgba(255,255,255,0.1)'
                : 'transparent';
        }}
    >
        {children}
    </button>
);
