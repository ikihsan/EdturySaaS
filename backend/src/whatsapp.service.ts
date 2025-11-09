
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Client, LocalAuth, Message } from 'whatsapp-web.js';
import qrcode from 'qrcode';
import { Server as IOServer } from 'socket.io';
import path from 'path/win32';


@Injectable()
export class WhatsappService implements OnModuleDestroy {

  private clients: Map<string, Client> = new Map();
  private io: IOServer | null = null;
  private qrDataUrls: Map<string, string | null> = new Map();
  private readyStates: Map<string, boolean> = new Map();

  async onModuleDestroy() {
    for (const client of this.clients.values()) {
      try { await client.destroy(); } catch(_) {}
    }
    this.clients.clear();
  }

  async initClient(ip: string, ua: string, browserId: string) {
      if (this.clients.has(browserId)) {
      
      console.log('Client already initialized for browserId:', browserId);
     const qr = this.qrDataUrls.get(browserId) ?? null;
      const ready = !!this.readyStates.get(browserId);

      return { logged: true, ready, qr };
    }
    const dataPath = path.join('.wwebjs_auth'); 
    const client = new Client({
      authStrategy: new LocalAuth({ dataPath, clientId: browserId }),
      puppeteer: {
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--single-process',
          '--disable-gpu'
        ],
      },
    });


    client.on('qr', async (qr) => {
      const dataUrl = await qrcode.toDataURL(qr);
      this.qrDataUrls.set(browserId, dataUrl);
      
      this.io?.emit('qr', { browserId, qr: dataUrl });
      console.log(`QR received for ${browserId}`);
    });

    client.on('ready', () => {
      this.readyStates.set(browserId, true);
      this.io?.emit('ready', { browserId, ready: true });
      console.log(`WhatsApp client ready for ${browserId}`);
    });

    client.on('message', (msg: Message) => {
      this.io?.emit('message', { browserId, from: msg.from, body: msg.body, timestamp: msg.timestamp });
    });

   
    this.clients.set(browserId, client);
    this.qrDataUrls.set(browserId, null);
    this.readyStates.set(browserId, false);

    client.initialize().catch(err => {
      console.error('Client init error for', browserId, err);
    });
  }

  
  async sendMessage(browserId: string, to: string, message: string) {
    const client = this.clients.get(browserId);
    if (!client || !this.readyStates.get(browserId)) throw new Error('Client not ready for browserId');
    let jid = to;
    if (!jid.includes('@')) jid = `${to}@c.us`;
    return client.sendMessage(jid, message);
  }

 
  async logout(browserId: string) {
    const client = this.clients.get(browserId);
    if (!client) return;
    try {
      await client.logout();
    } catch (err) {
      console.warn('Error during logout', err);
    }
    try { await client.destroy(); } catch (_) {}
    this.clients.delete(browserId);
    this.qrDataUrls.delete(browserId);
    this.readyStates.delete(browserId);
    console.log('Logged out and removed client for', browserId);
  }

  
 setIo(io: IOServer) {
    this.io = io;
   
    for (const [bid, qr] of this.qrDataUrls.entries()) {
      if (qr) this.io?.emit('qr', { browserId: bid, qr });
   }
   for (const [bid, ready] of this.readyStates.entries()) {
      this.io?.emit('ready', { browserId: bid, ready });
    }
  }
  getQr(browserId: string) { return this.qrDataUrls.get(browserId) ?? null; }
  isReady(browserId: string) { return !!this.readyStates.get(browserId); }
}
