import { Router } from 'express';

import { adminRouter } from './modules/admin/admin.routes.js';
import { newsletterRouter } from './modules/newsletter/newsletter.routes.js';
import { adminOrderRouter, orderRouter, paymentRouter } from './modules/orders/order.routes.js';
import { webhookRouter } from './modules/payments/payment.routes.js';
import { adminProductRouter, productRouter } from './modules/products/product.routes.js';
import { reviewRouter } from './modules/reviews/review.routes.js';
import { adminSiteRouter, siteRouter } from './modules/site/site.routes.js';
import { userRouter } from './modules/users/user.routes.js';

export const apiRouter = Router();

apiRouter.use('/admin', adminRouter);
apiRouter.use('/admin/products', adminProductRouter);
apiRouter.use('/admin/orders', adminOrderRouter);
apiRouter.use('/admin/site', adminSiteRouter);
apiRouter.use('/orders', orderRouter);
apiRouter.use('/payments', paymentRouter);
apiRouter.use('/payments', webhookRouter);
apiRouter.use('/products', productRouter);
apiRouter.use('/reviews', reviewRouter);
apiRouter.use('/newsletter', newsletterRouter);
apiRouter.use('/site', siteRouter);
apiRouter.use('/users', userRouter);
