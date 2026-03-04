import { ipcRenderer } from 'electron';

const removeAllListeners = (channel: string) => {
    ipcRenderer.removeAllListeners(channel);
};

const send = (channel: string, ...args: any[]) => {
    ipcRenderer.send(channel, ...args);
};

const invoke = (channel: string, ...args: any[]) => {
    return ipcRenderer.invoke(channel, ...args);
};

const on = (channel: string, cb: (...args: any[]) => void) => {
    ipcRenderer.on(channel, (_event, ...args) => cb(...args));
};

export const ipc = {
    invoke,
    on,
    removeAllListeners,
    send,
};

export type Ipc = typeof ipc;
