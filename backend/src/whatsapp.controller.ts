import { Controller, Get, Post, Body, Res, HttpException, UseGuards, Req, Query } from '@nestjs/common';
import { WhatsappService } from './whatsapp.service';
import type { Request } from 'express';

@Controller()
export class WhatsappController {
  constructor(private readonly wa: WhatsappService) {}

  @Get('qr')
  getQr(@Query('browserId') browserId?: string) {
    const qr = this.wa.getQr(browserId ?? '');
    return { qr, ready: this.wa.isReady(browserId ?? '') };
  }


  @Post('logout')
  async logout(@Body() body: { browserId: string }) {
    const { browserId } = body;
    await this.wa.logout(browserId);
    return { ok: true };
  }
  @Post('identify')
  async identify(@Body() body: any ,@Req() req: Request) {
     const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
     const ua = req.headers['user-agent'];
    const browserId = await body.browserId;
    console.log('Identification request from IP:', ip, 'User-Agent:', ua, 'BrowserId:', browserId);
    return await this.wa.initClient(ip as string, ua as string, browserId);
  }
  @Post('send')
  async send(@Body() body: { browserId: string; to: string; message: string }) {
    const { browserId, to, message } = body;
    if (!browserId || !to || !message) throw new HttpException('Invalid payload', 400);
    try {
      const res = await this.wa.sendMessage(browserId, to, message);
      return { ok: true, res };
    } catch (err) {
      throw new HttpException(String(err), 500);
    }
  }
}
