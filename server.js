import { Server } from 'socket.io';
import http from 'http';

const server = http.createServer();
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || '*', // Use env for production, e.g., your app URL
    methods: ['GET', 'POST'],
  },
});

io.on('connection', (socket) => {
  console.log('New client connected:', socket.id);

  // Join user to their personal room
  socket.on('join', (userId) => {
    socket.join(`user:${userId}`);
    console.log(`User ${userId} joined their room`);
  });

  // Emit event to specific user (used by API routes)
  socket.on('emit-to-user', ({ userId, event, data }) => {
    io.to(`user:${userId}`).emit(event, data);
    console.log(`📤 Emitted ${event} to user ${userId}`);
  });

  // Join conversation room
  socket.on('join-conversation', (conversationId) => {
    socket.join(`conversation:${conversationId}`);
    console.log(`Socket ${socket.id} joined conversation ${conversationId}`);
  });

  // Leave conversation room
  socket.on('leave-conversation', (conversationId) => {
    socket.leave(`conversation:${conversationId}`);
    console.log(`Socket ${socket.id} left conversation ${conversationId}`);
  });

  // Handle typing indicator
  socket.on('typing', (data) => {
    socket.to(`conversation:${data.conversationId}`).emit('user-typing', {
      userId: data.userId,
      userName: data.userName,
    });
  });

  // Handle stop typing
  socket.on('stop-typing', (data) => {
    socket.to(`conversation:${data.conversationId}`).emit('user-stop-typing', {
      userId: data.userId,
    });
  });

  // Handle mark as read
  socket.on('mark-as-read', (data) => {
    socket.to(`conversation:${data.conversationId}`).emit('messages-read', {
      userId: data.userId,
    });
  });

  // Send message: Create message object, then broadcast to conversation and user rooms
  socket.on('sendMessage', async ({ conversationId, userId, content }) => {
    try {
      const message = {
        id: Date.now().toString(),
        conversationId,
        senderId: userId,
        content,
        createdAt: new Date(),
      };
      // Broadcast to conversation room (all participants)
      io.to(`conversation:${conversationId}`).emit('newMessage', message);
      // Optionally notify personal user rooms (e.g., for push if offline, but since connected, it's redundant here)
      // message.conversation.participants.forEach(participant => io.to(`user:${participant.id}`).emit('newMessageNotification', { conversationId, message }));
    } catch (error) {
      console.error('Message send error:', error);
      socket.emit('error', { message: 'Failed to send message' });
    }
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Socket server running on port ${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  server.close();
});