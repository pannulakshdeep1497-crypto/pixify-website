# Pixify Photobooth website

Plain HTML, CSS and JavaScript. Nothing to install or build.

| To change | Edit |
|---|---|
| Words, FAQ, links | `index.html` |
| Colours (top of the file) and layout | `style.css` |
| Quote email address, event types | `script.js` |
| Photos | Replace the file in `images/`, keeping the same name |

## After changing style.css or script.js
In `index.html`, raise the number in `style.css?v=2` or `script.js?v=2` by one.
Otherwise returning visitors may see the old file for a while.

## Quote requests
The form opens the visitor's own email app with a message to the address in `EMAIL` (top of `script.js`).
The request is only sent once they press send there.

## Reviews
Each review is one `<li>` block in the Reviews section of `index.html`. Copy a block to add another.
