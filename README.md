# CSIT-25-S4-23 Tripmate Final Year Project

This is a **full-stack web application** built with:

- **Frontend: React.js**<br>
  Create new page under `/frontend/src/pages`.<br>
  Components under `/frontend/src/components`.<br>
  Reusable functions under `/frontend/src/common/utils.js`.


- **Backend: Node.js + Express**<br>
  Create api routes under `/backend/routes`.<br>
  Reusable functions under `/backend/common/utils.js`.<br> 
**(folder route must be added to server.js)**


- **Database: Postgres**<br>
  Please install `pgAdmin4` to your desktop to connect to the database. <br> 
**(chatgpt if not sure how to download)**


- **Cloud Storage: Firebase**<br>
For images storage.

## Prerequisites
Before you begin, ensure you have the following installed:

<table width="100%">
  <thead>
    <tr>
      <th>Tool</th>
      <th>Minimum Version</th>
      <th>Description</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><b>Node.js</b></td>
      <td>&gt;= 18.x</td>
      <td>Required to run Next.js — <a href="https://nodejs.org/">Download Node.js</a></td>
    </tr>
    <tr>
      <td><b>npm</b></td>
      <td>&gt;= 9.x / &gt;= 1.22.x</td>
      <td>Package manager for installing dependencies</td>
    </tr>
  </tbody>
</table>


## Collaboration

Create new branch for each new features, and merge them to the main branch after testing.

## Run Locally

### Environment Variables

Create a `.env` file in the project root. [Enviroment Files](https://drive.google.com/drive/folders/18TnzpFtfoGcbFf34ChF17go6dNTcAtz3?usp=sharing) <br>
**(include .env file to the respective folders)**



### Clone this repository
```bash
https://github.com/jocelynyjss/tripmate.git
```


### Install required frontend dependencies and start client
```bash
cd frontend
npm install
npm start
```


### Install required server dependencies and start server
```bash
cd backend
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.
