# FoodWell

## Facebook Pixel

Set `VITE_META_PIXEL_ID` to the numeric Pixel ID from Meta Events Manager before starting the development server or building for deployment. Set the same variable in the deployment build environment. Leave it empty to disable the Pixel. The site sends a `PageView` event on client-side route changes; it does not send account or order details as custom events.