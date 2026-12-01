# PDF Unificado

Site com duas ferramentas gratuitas:

- **Juntar PDFs** em um único arquivo
- **Imagens para PDF** (JPG, PNG e WEBP)

Tudo roda no navegador, sem enviar os arquivos para um servidor.

## Acesso Online

- Juntar PDFs: https://rickyalm.github.io/PDF_Unificado/#juntar-pdf
- Imagens para PDF: https://rickyalm.github.io/PDF_Unificado/#imagens-para-pdf

## Funcionalidades

### Juntar PDFs

- Lista com miniatura, número de páginas e tamanho de cada arquivo
- Ordem dos arquivos por arrastar e soltar ou pelos botões (também no teclado)
- Organizador para ampliar, reordenar e remover páginas

### Imagens para PDF

- Aceita JPG, JPEG, PNG e WEBP
- Grade com miniaturas e ordem ajustável
- Uma imagem por página

### Interface

- Arquivos podem ser soltos em qualquer lugar da página
- PDF pronto na própria página, com opções para visualizar, baixar ou voltar e editar
- Cada ferramenta tem um link próprio
- Temas claro e escuro, com a escolha salva no navegador
- Layout para computador e celular

## Tecnologias

- HTML5, CSS3, JavaScript (ES Modules)
- Bootstrap 5
- pdf-lib
- pdf.js
- SortableJS
- SweetAlert2
- download.js
- Font Awesome

## Estrutura do Projeto

```
.
├── LICENSE
├── README.md
└── src
    ├── index.html
    └── assets
        ├── css
        │   └── style.css
        ├── fonts
        │   ├── CenturyGothic
        │   │   └── COPYRIGHT.txt
        │   └── Poppins
        │       └── OFL.txt
        ├── img
        └── js
            ├── core
            │   └── main.js
            ├── image
            │   └── imageToPdf.js
            ├── pdf
            │   ├── pdfMerger.js
            │   ├── pdfRenderer.js
            │   ├── pdfViewer.js
            │   └── thumbnailQueue.js
            ├── ui
            │   ├── dragAndDrop.js
            │   ├── fileList.js
            │   ├── fileManagement.js
            │   ├── hideConfiguration.js
            │   ├── imageManagement.js
            │   ├── loading.js
            │   ├── modeSelector.js
            │   ├── pageOrganizer.js
            │   ├── pagination.js
            │   ├── themeManager.js
            │   └── workspace.js
            └── utils
                └── index.js
```

## Como Usar Localmente

1. Clone o repositorio:

```bash
git clone https://github.com/RickyAlm/PDF_Unificado.git
```

2. Na pasta do projeto, inicie um servidor local (os módulos JavaScript não funcionam abrindo o arquivo direto):

```bash
python3 -m http.server 8000 --directory src
```

3. Acesse http://localhost:8000. Não é preciso instalar dependências nem gerar build.

## Privacidade

- Processamento local no navegador
- Nenhum arquivo enviado para servicos externos

## Observacoes

- Requer navegador moderno com suporte a ES Modules
- Arquivos grandes podem consumir bastante memoria do navegador

## Licenca

Projeto licenciado sob MIT.

- Century Gothic: ver arquivo de copyright em src/assets/fonts/CenturyGothic
- Poppins: SIL Open Font License 1.1 em src/assets/fonts/Poppins

## Contribuicoes

Pull requests e sugestoes sao bem-vindos.
