"use client";

import React, { useEffect, useState, useRef } from 'react';
import io, { Socket } from 'socket.io-client';
import axios from 'axios';
import Head from 'next/head';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3006';
const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:3006';

type IncomingMessage = {
	from: string;
	body: string;
	timestamp: number;
};

export default function Home() {
	const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
	const [connected, setConnected] = useState(false);
	const [messages, setMessages] = useState<IncomingMessage[]>([]);
	const [to, setTo] = useState<string>('');
	const [text, setText] = useState<string>('');
	const socketRef = useRef<Socket | null>(null);
	const [statusText, setStatusText] = useState<string>('Initializing...');
	const [sending, setSending] = useState(false);

	useEffect(() => {
		const socket = io(SOCKET_URL, { transports: ['websocket'] });
		socketRef.current = socket;

		socket.on('connect', () => setStatusText('Socket connected'));

		socket.on('qr', (dataUrl: string) => {
			setQrDataUrl(dataUrl);
			setStatusText('QR received — scan with your phone (WhatsApp → Linked Devices → Link a device)');
		});

		socket.on('ready', () => {
			setConnected(true);
			setQrDataUrl(null);
			setStatusText('WhatsApp client is ready (connected)');
		});

		socket.on('message', (msg: IncomingMessage) => setMessages(prev => [msg, ...prev]));

		socket.on('disconnect', () => {
			setStatusText('Socket disconnected — retrying...');
			setConnected(false);
		});

		(async () => {
			try {
				const res = await axios.get(`${API_URL}/qr`);
				if (res?.data?.qr) setQrDataUrl(res.data.qr);
				if (res?.data?.ready) {
					setConnected(true);
					setStatusText('WhatsApp client is ready (connected)');
					setQrDataUrl(null);
				}
			} catch (err) {
			}
		})();

		return () => {
			socket.disconnect();
		};
	}, []);

	async function sendMessage(e: React.FormEvent) {
		e.preventDefault();
		if (!to || !text) {
			alert('Fill both phone (country+number) and message');
			return;
		}
		  console.log('Attempting send', { to, message: text, socketId: socketRef.current?.id, socketConnected: socketRef.current?.connected });

        try {
            const resp = await axios.post(`${API_URL}/send`, { to, message: text });
            console.log('Send succeeded', resp.status, resp.data);
            setText('');
            setStatusText('Message sent (check phone/recipient).');
        } catch (err: any) {
            // Log full error for debugging
            console.error('Send error:', err);
            console.error('Response (if any):', err?.response);

            const statusCode = err?.response?.status;
            const data = err?.response?.data;
            const msg = data?.status || data?.message || err.message || 'Send failed';

            alert(`Send failed (${statusCode || 'no-code'}): ${msg}`);
            setStatusText(`Send failed (${statusCode || 'no-code'}): ${String(msg)}`);
        } finally {
            setSending(false);
        }
	}

	return (
		<>
			<Head>
				<title>WhatsApp Web — Frontend</title>
				<meta name="viewport" content="width=device-width, initial-scale=1" />
			</Head>

			<main style={styles.container}>
				<h1 style={styles.h1}>WhatsApp Web — Demo (Frontend)</h1>

				<p style={styles.status}><strong>Status:</strong> {statusText}</p>

				<section style={styles.card}>
					<h2>Scan QR</h2>
					{!connected && qrDataUrl && (
						<>
							<p>Open WhatsApp on your phone → Menu → Linked Devices → Link a device → Scan the QR below:</p>
							<div style={{ textAlign: 'center' }}>
								<img src={qrDataUrl} alt="WhatsApp QR" style={{ maxWidth: 300, width: '80%' }} />
							</div>
						</>
					)}
					{!connected && !qrDataUrl && (
						<p>No QR available right now. Wait for the backend to produce a QR (or restart the backend client).</p>
					)}
					{connected && <p>Connected to WhatsApp. You can send messages below.</p>}
				</section>

      
				<section style={styles.card}>
					<h2>Send Message</h2>
					<form onSubmit={sendMessage} style={{ display: 'grid', gap: 10 }}>
						<label>
							To (international number without +, e.g. 9198... or 1415...):
							<input
								value={to}
								onChange={(e) => setTo(e.target.value.trim())}
								placeholder="9198XXXXXXXX"
								style={styles.input}
							/>
						</label>

						<label>
							Message:
							<textarea
								value={text}
								onChange={(e) => setText(e.target.value)}
								placeholder="Type your message..."
								rows={4}
								style={styles.textarea}
							/>
						</label>

						<div style={{ display: 'flex', gap: 8 }}>
							<button type="submit" disabled={sending} style={styles.button}>
								{sending ? 'Sending…' : 'Send'}
							</button>
						</div>
					</form>
				</section>

				<section style={styles.card}>
					<h2>Incoming Messages (real-time)</h2>
					{messages.length === 0 && <p>No messages yet.</p>}
					<ul style={styles.messageList}>
						{messages.map((m, i) => (
							<li key={i} style={styles.messageItem}>
								<div style={{ fontSize: 12, color: '#555' }}>{new Date(m.timestamp * 1000).toLocaleString()}</div>
								<div><strong>{m.from}:</strong></div>
								<div>{m.body}</div>
							</li>
						))}
					</ul>
				</section>
				<footer style={{ marginTop: 20, color: '#666' }}>
					<small>Only scan your own device. Protect your backend and auth files.</small>
				</footer>
			</main>
		</>
	);
}

const styles: { [k: string]: React.CSSProperties } = {
	container: { maxWidth: 900, margin: '24px auto', padding: 20, fontFamily: 'system-ui, sans-serif' },
	h1: { margin: '0 0 10px 0' },
	status: { marginTop: 4 },
	card: { padding: 16, border: '1px solid #eee', borderRadius: 8, marginTop: 12, background: '#fff' },
	input: { width: '100%', padding: 8, marginTop: 6, borderRadius: 4, border: '1px solid #ddd' },
	textarea: { width: '100%', padding: 8, marginTop: 6, borderRadius: 4, border: '1px solid #ddd' },
	button: { padding: '8px 14px', borderRadius: 6, border: 'none', background: '#0b6cff', color: '#fff', cursor: 'pointer' },
	messageList: { listStyle: 'none', padding: 0, margin: 0 },
	messageItem: { padding: 10, borderBottom: '1px solid #f1f1f1' }
};

