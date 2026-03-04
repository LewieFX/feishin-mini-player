/* eslint-disable perfectionist/sort-imports */
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import 'overlayscrollbars/overlayscrollbars.css';
import '/styles/overlayscrollbars.css';
import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@mantine/notifications/styles.css';
import isElectron from 'is-electron';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';

import i18n from '/@/i18n/i18n';
import { openSettingsModal } from '/@/renderer/features/settings/utils/open-settings-modal';
import { WebAudioContext } from '/@/renderer/features/player/context/webaudio-context';
import { useCheckForUpdates } from '/@/renderer/hooks/use-check-for-updates';
import { useSyncSettingsToMain } from '/@/renderer/hooks/use-sync-settings-to-main';
import { AppRouter } from '/@/renderer/router/app-router';
import { useCssSettings, useHotkeySettings, useLanguage } from '/@/renderer/store';
import { useAppTheme } from '/@/renderer/themes/use-app-theme';
import { sanitizeCss } from '/@/renderer/utils/sanitize';
import { WebAudio } from '/@/shared/types/types';
import '/@/shared/styles/global.css';
import { PlayerProvider } from '/@/renderer/features/player/context/player-context';
import { AudioPlayers } from '/@/renderer/features/player/components/audio-players';
import { getItemImageUrl } from '/@/renderer/components/item-image/item-image';
import { usePlayerStoreBase } from '/@/renderer/store/player.store';
import { LibraryItem } from '/@/shared/types/domain-types';

const ReleaseNotesModal = lazy(() =>
    import('./release-notes-modal').then((module) => ({
        default: module.ReleaseNotesModal,
    })),
);

const ipc = isElectron() ? window.api.ipc : null;

export const App = () => {
    const { mode, theme } = useAppTheme();
    const language = useLanguage();

    const { content, enabled } = useCssSettings();
    const { bindings } = useHotkeySettings();
    const cssRef = useRef<HTMLStyleElement | null>(null);

    useSyncSettingsToMain();
    useCheckForUpdates();

    const [webAudio, setWebAudio] = useState<WebAudio>();

    useEffect(() => {
        if (enabled && content) {
            // Yes, CSS is sanitized here as well. Prevent a suer from changing the
            // localStorage to bypass sanitizing.
            const sanitized = sanitizeCss(content);
            if (!cssRef.current) {
                cssRef.current = document.createElement('style');
                document.body.appendChild(cssRef.current);
            }

            cssRef.current.textContent = sanitized;

            return () => {
                cssRef.current!.textContent = '';
            };
        }

        return () => {};
    }, [content, enabled]);

    const webAudioProvider = useMemo(() => {
        return { setWebAudio, webAudio };
    }, [webAudio]);

    useEffect(() => {
        if (isElectron()) {
            ipc?.send('set-global-shortcuts', bindings);
        }
    }, [bindings]);

    useEffect(() => {
        if (language) {
            i18n.changeLanguage(language);
        }
    }, [language]);

    useEffect(() => {
        if (isElectron()) {
            window.api.utils.rendererOpenSettings(() => {
                openSettingsModal();
            });

            return () => {
                ipc?.removeAllListeners('renderer-open-settings');
            };
        }
        return undefined;
    }, []);

    useEffect(() => {
        if (!isElectron()) return undefined;

        let lastCurrentTime = 0;
        let animFrame: number;

        const sendState = () => {
            const state = usePlayerStoreBase.getState();
            const idx = state.player.index;
            const uniqueId = state.queue.default[idx];
            const song = uniqueId ? state.queue.songs[uniqueId] : undefined;

            ipc?.send('mini-player:state-update', {
                currentSong: song
                    ? {
                          albumImageUrl:
                              getItemImageUrl({
                                  id: song.imageId ?? undefined,
                                  imageUrl: song.imageUrl,
                                  itemType: LibraryItem.SONG,
                                  serverId: song._serverId,
                                  type: 'itemCard',
                              }) ?? null,
                          artist: song.artistName ?? '',
                          duration: song.duration ?? 0,
                          id: song.id,
                          serverId: song._serverId,
                          title: song.name ?? '',
                          userFavorite: song.userFavorite,
                          userRating: song.userRating,
                      }
                    : null,
                currentTime: lastCurrentTime,
                muted: state.player.muted,
                status: state.player.status,
                volume: state.player.volume,
            });
        };

        const unsubscribe = usePlayerStoreBase.subscribe(sendState);

        // Immediately push state when mini player requests it (on window minimize)
        ipc?.on('mini-player:request-state-push', sendState);

        // Poll current time at 1 Hz to update progress bar
        const updateTime = () => {
            const mpv = window.api?.mpvPlayer;
            if (mpv) {
                mpv.getCurrentTime?.().then((t: number | undefined) => {
                    if (t !== undefined && t !== lastCurrentTime) {
                        lastCurrentTime = t;
                        sendState();
                    }
                });
            }
            animFrame = window.setTimeout(updateTime, 1000) as unknown as number;
        };
        updateTime();

        return () => {
            unsubscribe();
            clearTimeout(animFrame);
            ipc?.removeAllListeners('mini-player:request-state-push');
        };
    }, []);

    const notificationStyles = useMemo(
        () => ({
            root: {
                marginBottom: 90,
            },
        }),
        [],
    );

    return (
        <MantineProvider forceColorScheme={mode} theme={theme}>
            <Notifications
                containerWidth="300px"
                position="bottom-center"
                styles={notificationStyles}
                zIndex={50000}
            />
            <WebAudioContext.Provider value={webAudioProvider}>
                <PlayerProvider>
                    <AudioPlayers />
                    <AppRouter />
                </PlayerProvider>
            </WebAudioContext.Provider>
            <Suspense fallback={null}>
                <ReleaseNotesModal />
            </Suspense>
        </MantineProvider>
    );
};
